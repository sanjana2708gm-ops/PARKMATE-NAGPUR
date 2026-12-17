import { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Lock, ShieldCheck, XCircle, MapPin } from 'lucide-react';
import { useAuth } from '../App';
import { InfoVerifiedBadge, LegalStatusBadge } from '../components/parking/LegalStatusBadge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Input from '../components/ui/Input';
import StatCard from '../components/ui/StatCard';
import StatusBanner from '../components/ui/StatusBanner';
import { formatISTDateTime } from '../lib/datetime';
import { signInWithPassword } from '../services/authService';
import { fetchRecentAdminAuditLogs } from '../services/auditService';
import {
  adminAssignAttendant,
  adminFetchProfiles,
  adminReviewReport,
  adminUpdateLegalStatus,
  adminVerifyZoneInfo,
  fetchParkingReports,
  fetchParkingZones,
} from '../services/parkingService';

export default function AdminDashboardPage() {
  const { user, profile, authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [zones, setZones] = useState([]);
  const [reports, setReports] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [legalSourceByZone, setLegalSourceByZone] = useState({});
  const [assignAttendantByZone, setAssignAttendantByZone] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const loadAdminData = async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      const [z, r, p, a] = await Promise.all([
        fetchParkingZones(),
        fetchParkingReports('pending'),
        adminFetchProfiles(),
        fetchRecentAdminAuditLogs(20),
      ]);
      setZones(z);
      setReports(r);
      setProfiles(p);
      setAuditLogs(a);
    } catch (err) {
      setErrorMessage(err.message || 'Could not load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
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

  const runAdminAction = async (fn, successText) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await fn();
      setStatusMessage(successText);
      await loadAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Action failed.');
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-charcoal-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-charcoal-900">Administrator Sign In</h1>
              <p className="text-xs text-charcoal-600">
                Manage legal approvals, info verification, pending reports, and attendant assignments.
              </p>
            </div>
          </div>
          {authError && <StatusBanner tone="error">{authError}</StatusBanner>}
          <form onSubmit={handleSignIn} className="space-y-3">
            <Input
              id="admin-email"
              label="Admin Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              id="admin-password"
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

  if (!isAdmin) {
    return (
      <EmptyState
        icon={Lock}
        title="Administrator Privileges Required"
        description={`Signed in as role "${profile?.role || 'driver'}". Only administrators can review pending reports, verify zone information, and approve legal parking status.`}
      />
    );
  }

  const approvedCount = zones.filter((z) => z.legal_status === 'approved').length;
  const awaitingCount = zones.filter((z) => z.legal_status === 'awaiting_confirmation').length;
  const staffProfiles = profiles.filter((p) => p.role === 'attendant' || p.role === 'admin');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-charcoal-900">Admin Governance Dashboard</h1>
        <p className="text-xs text-charcoal-600">
          Verifying zone information does not grant legal approval. Only zones explicitly marked{' '}
          <strong>Legally Approved</strong> (with source) are visible to drivers.
        </p>
      </div>

      {errorMessage && <StatusBanner tone="error">{errorMessage}</StatusBanner>}
      {statusMessage && <StatusBanner tone="success">{statusMessage}</StatusBanner>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Legally Approved Zones" value={approvedCount} icon={ShieldCheck} />
        <StatCard
          label="Awaiting Confirmation"
          value={awaitingCount}
          icon={MapPin}
          tone="amber"
          subtext="Hidden from public drivers"
        />
        <StatCard label="Pending Reports" value={reports.length} icon={ClipboardList} tone="dark" />
      </div>

      {/* Pending Reports Queue */}
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-charcoal-900">Pending Community Reports ({reports.length})</h2>
        {loading ? (
          <p className="text-xs text-charcoal-500">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="text-xs text-charcoal-500">No pending community reports to moderate.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <div key={rep.id} className="rounded-xl border border-charcoal-200 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase text-brand-700">{rep.report_type}</span>
                    <h3 className="text-sm font-bold text-charcoal-900">
                      {rep.proposed_name || `Zone Update (${rep.zone_id?.slice(0, 8)})`}
                    </h3>
                    <p className="text-xs text-charcoal-600">
                      {rep.area_landmark || 'No landmark'} • Submitted {formatISTDateTime(rep.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        runAdminAction(
                          () => adminReviewReport({ reportId: rep.id, decision: 'approved', verifyInfo: false }),
                          'Report approved (new zones enter as Awaiting Official Confirmation).'
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Publish
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        runAdminAction(
                          () =>
                            adminReviewReport({
                              reportId: rep.id,
                              decision: 'rejected',
                              rejectionReason: 'Duplicate or unverified submission',
                            }),
                          'Report rejected and logged.'
                        )
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
                {rep.notes && <p className="text-xs text-charcoal-700">{rep.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* All Zones Governance (Legal Status vs Info Verification) */}
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-charcoal-900">All Parking Zones ({zones.length})</h2>
        {zones.length === 0 ? (
          <p className="text-xs text-charcoal-500">No parking zones in database yet.</p>
        ) : (
          <div className="space-y-4">
            {zones.map((zone) => (
              <div key={zone.id} className="rounded-xl border border-charcoal-200 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-charcoal-900">{zone.name}</h3>
                    <p className="text-xs text-charcoal-600">{zone.area_landmark}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <LegalStatusBadge legalStatus={zone.legal_status} />
                    <InfoVerifiedBadge isVerified={zone.is_info_verified} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-2 rounded-xl bg-charcoal-50 p-3">
                    <p className="text-xs font-bold text-charcoal-800">Legal Status Control</p>
                    <Input
                      id={`legal-src-${zone.id}`}
                      placeholder="Approval source (e.g., NMC / Nagpur Traffic Police Ref)"
                      value={legalSourceByZone[zone.id] ?? zone.legal_approval_source ?? ''}
                      onChange={(e) =>
                        setLegalSourceByZone((prev) => ({ ...prev, [zone.id]: e.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          runAdminAction(
                            () =>
                              adminUpdateLegalStatus({
                                zoneId: zone.id,
                                legalStatus: 'approved',
                                legalApprovalSource:
                                  legalSourceByZone[zone.id] ?? zone.legal_approval_source ?? '',
                              }),
                            `Marked "${zone.name}" as Legally Approved.`
                          )
                        }
                      >
                        Approve Legal
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          runAdminAction(
                            () =>
                              adminUpdateLegalStatus({
                                zoneId: zone.id,
                                legalStatus: 'not_permitted',
                                reason: 'Marked not permitted by admin',
                              }),
                            `Marked "${zone.name}" as Not Permitted.`
                          )
                        }
                      >
                        Not Permitted
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-xl bg-charcoal-50 p-3">
                    <p className="text-xs font-bold text-charcoal-800">
                      Info Verification &amp; Attendant Assignment
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          runAdminAction(
                            () =>
                              adminVerifyZoneInfo({
                                zoneId: zone.id,
                                isVerified: !zone.is_info_verified,
                              }),
                            `Updated info verification for "${zone.name}".`
                          )
                        }
                      >
                        {zone.is_info_verified ? 'Unverify Info' : 'Verify Info Only'}
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <select
                        className="flex-1 rounded-xl border border-charcoal-200 bg-white px-2.5 py-1.5 text-xs"
                        value={assignAttendantByZone[zone.id] || ''}
                        onChange={(e) =>
                          setAssignAttendantByZone((prev) => ({ ...prev, [zone.id]: e.target.value }))
                        }
                      >
                        <option value="">Select staff to assign...</option>
                        {staffProfiles.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.full_name || sp.id.slice(0, 8)} ({sp.role})
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        variant="dark"
                        disabled={!assignAttendantByZone[zone.id]}
                        onClick={() =>
                          runAdminAction(
                            () =>
                              adminAssignAttendant({
                                attendantId: assignAttendantByZone[zone.id],
                                zoneId: zone.id,
                                assignedBy: user.id,
                              }),
                            `Assigned attendant to "${zone.name}".`
                          )
                        }
                      >
                        Assign
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Admin Audit Log */}
      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-charcoal-900">Recent Admin Audit Logs (IST)</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-charcoal-500">No administrative actions recorded yet.</p>
        ) : (
          <div className="divide-y divide-charcoal-100">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-bold text-charcoal-900">{log.action_type}</span>
                  <span className="ml-2 text-charcoal-600">
                    ({log.target_table} • {log.target_id.slice(0, 8)})
                  </span>
                  {log.reason && <span className="ml-2 text-charcoal-500">— {log.reason}</span>}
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
