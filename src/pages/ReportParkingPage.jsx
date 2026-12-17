import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Crosshair, Send } from 'lucide-react';
import { useAuth } from '../App';
import AuthCard from '../components/auth/AuthCard';
import ParkingMapView from '../components/parking/ParkingMapView';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import StatusBanner from '../components/ui/StatusBanner';
import {
  AVAILABILITY_OPTIONS,
  FEE_TYPE_OPTIONS,
  NAGPUR_CENTER,
  REPORT_CLIENT_COOLDOWN_MS,
  VEHICLE_TYPE_OPTIONS,
} from '../config/parkingConfig';
import {
  fetchParkingZones,
  findNearbyDuplicateZone,
  submitParkingReport,
} from '../services/parkingService';

const REPORT_TYPES = [
  { value: 'new_zone', label: 'New Parking Location' },
  { value: 'status_update', label: 'Update Observed Availability' },
  { value: 'closure_alert', label: 'Report Temporary Closure / Blockage' },
  { value: 'correction', label: 'Report Information Correction' },
];

export default function ReportParkingPage() {
  const { user, profile, authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const initialZoneId = searchParams.get('zoneId') || '';

  const [zones, setZones] = useState([]);
  const [reportType, setReportType] = useState(initialZoneId ? 'status_update' : 'new_zone');
  const [zoneId, setZoneId] = useState(initialZoneId);
  const [proposedName, setProposedName] = useState('');
  const [areaLandmark, setAreaLandmark] = useState('');
  const [pickerPosition, setPickerPosition] = useState({
    lat: NAGPUR_CENTER.lat,
    lng: NAGPUR_CENTER.lng,
  });
  const [vehicleTypes, setVehicleTypes] = useState(['2-wheeler', '4-wheeler']);
  const [feeType, setFeeType] = useState('unknown');
  const [reportedAvailability, setReportedAvailability] = useState('plenty');
  const [notes, setNotes] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successId, setSuccessId] = useState('');

  useEffect(() => {
    fetchParkingZones().then(setZones).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    if (reportType !== 'new_zone') {
      setDuplicateMatch(null);
      return;
    }
    findNearbyDuplicateZone(pickerPosition.lat, pickerPosition.lng, proposedName)
      .then((match) => {
        if (active) setDuplicateMatch(match);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reportType, pickerPosition.lat, pickerPosition.lng, proposedName]);

  const toggleVehicle = (val) => {
    setVehicleTypes((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickerPosition({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setError('');
      },
      () => setError('Could not access your GPS location. Tap the map to place a pin manually.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessId('');

    const lastSent = Number(localStorage.getItem('parkmate_last_report_ts') || 0);
    if (Date.now() - lastSent < REPORT_CLIENT_COOLDOWN_MS) {
      setError('Please wait at least 60 seconds between report submissions.');
      return;
    }

    if (reportType === 'new_zone' && proposedName.trim().length < 2) {
      setError('Please enter a valid parking zone name (at least 2 characters).');
      return;
    }

    if (reportType !== 'new_zone' && !zoneId) {
      setError('Please select an existing parking zone for this update.');
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitParkingReport({
        zoneId: reportType === 'new_zone' ? null : zoneId,
        reportType,
        proposedName: reportType === 'new_zone' ? proposedName.trim() : null,
        areaLandmark: areaLandmark.trim() || null,
        latitude: reportType === 'new_zone' ? pickerPosition.lat : null,
        longitude: reportType === 'new_zone' ? pickerPosition.lng : null,
        vehicleTypes,
        feeType,
        reportedAvailability,
        notes: notes.trim() || null,
        potentialDuplicateOf: duplicateMatch?.zone?.id || null,
      });

      localStorage.setItem('parkmate_last_report_ts', String(Date.now()));
      setSuccessId(id);
      setProposedName('');
      setAreaLandmark('');
      setNotes('');
    } catch (err) {
      setError(err.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-charcoal-900">Report Parking in Nagpur</h1>
        <p className="mt-1 text-xs text-charcoal-600">
          Community submissions remain <strong>pending</strong> until reviewed by an administrator. New
          locations require separate official legal confirmation before appearing as driver recommendations.
        </p>
      </div>

      {authLoading ? (
        <Card className="py-8 text-center text-sm text-charcoal-500">Checking your session...</Card>
      ) : !user ? (
        <div className="mx-auto max-w-md space-y-3">
          <StatusBanner tone="info" title="Driver Sign-In Required">
            Sign in or create a free driver account to submit parking reports and help keep Nagpur
            parking data accurate.
          </StatusBanner>
          <AuthCard
            title="Driver Sign In"
            subtitle="Authenticate to submit community parking reports."
          />
        </div>
      ) : (
        <>
          <StatusBanner tone="info" title={`Reporting as ${profile?.full_name || user.email}`}>
            Account role: <strong className="capitalize">{profile?.role || 'driver'}</strong> •
            Submissions are rate-limited and reviewed by administrators.
          </StatusBanner>

      {successId && (
        <StatusBanner tone="success" title="Report Submitted for Moderation">
          Your report (ID: <code>{successId}</code>) is now <strong>pending admin review</strong>. Thank you
          for helping keep Nagpur parking data accurate.
        </StatusBanner>
      )}

      {error && <StatusBanner tone="error">{error}</StatusBanner>}

      {duplicateMatch && (
        <StatusBanner tone="warning" title="Possible Existing Parking Zone Nearby">
          Found <strong>{duplicateMatch.zone.name}</strong> ({duplicateMatch.distanceMeters}m away). If
          this is the same location, consider switching to <em>Update Observed Availability</em> or{' '}
          <Link to={`/parking/${duplicateMatch.zone.id}`} className="underline font-semibold">
            view the existing zone
          </Link>
          .
        </StatusBanner>
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Select
            id="report-type"
            label="Report Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            options={REPORT_TYPES}
          />

          {reportType === 'new_zone' ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="proposed-name"
                  label="Parking Zone Name *"
                  value={proposedName}
                  onChange={(e) => setProposedName(e.target.value)}
                  placeholder="e.g., Sitabuldi Metro East Lot"
                  required
                />
                <Input
                  id="area-landmark"
                  label="Area / Landmark *"
                  value={areaLandmark}
                  onChange={(e) => setAreaLandmark(e.target.value)}
                  placeholder="e.g., Near Variety Square, Sitabuldi"
                  required
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                    Pin Location on Nagpur Map *
                  </span>
                  <Button type="button" size="sm" variant="secondary" onClick={handleUseMyLocation}>
                    <Crosshair className="h-3.5 w-3.5" />
                    Use My Location
                  </Button>
                </div>
                <ParkingMapView
                  zones={zones}
                  center={pickerPosition}
                  zoom={14}
                  heightClass="h-64"
                  pickerPosition={pickerPosition}
                  onPickPosition={setPickerPosition}
                />
                <p className="text-xs text-charcoal-500">
                  Tap anywhere on the map to adjust pin: {pickerPosition.lat}, {pickerPosition.lng}
                </p>
              </div>
            </>
          ) : (
            <Select
              id="existing-zone"
              label="Select Approved Parking Zone *"
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              options={[
                { value: '', label: '— Choose a parking zone —' },
                ...zones.map((z) => ({ value: z.id, label: `${z.name} (${z.area_landmark})` })),
              ]}
            />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              id="reported-availability"
              label="Observed Availability"
              value={reportedAvailability}
              onChange={(e) => setReportedAvailability(e.target.value)}
              options={AVAILABILITY_OPTIONS}
            />
            <Select
              id="fee-type"
              label="Fee Type"
              value={feeType}
              onChange={(e) => setFeeType(e.target.value)}
              options={FEE_TYPE_OPTIONS}
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-charcoal-700">
              Supported Vehicles
            </span>
            <div className="flex flex-wrap gap-2">
              {VEHICLE_TYPE_OPTIONS.map((vt) => {
                const active = vehicleTypes.includes(vt.value);
                return (
                  <button
                    key={vt.value}
                    type="button"
                    onClick={() => toggleVehicle(vt.value)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                        : 'border-charcoal-200 bg-white text-charcoal-700'
                    }`}
                  >
                    {vt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-notes" className="block text-xs font-semibold uppercase tracking-wide text-charcoal-700">
              Notes / Restrictions Observed
            </label>
            <textarea
              id="report-notes"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Entry from main road, shaded 2-wheeler bay, fee ₹20/hr..."
              className="w-full rounded-xl border border-charcoal-200 bg-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-brand-600 focus:outline-none"
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
            <Send className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Submit Report for Review'}
          </Button>
        </form>
      </Card>
        </>
      )}
    </div>
  );
}
