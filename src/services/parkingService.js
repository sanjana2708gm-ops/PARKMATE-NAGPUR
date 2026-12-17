import { DUPLICATE_RADIUS_METERS } from '../config/parkingConfig';
import { normalizeSupabaseError } from '../lib/errors';
import { haversineDistanceKm } from '../lib/recommendations';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Fetches parking zones visible to the current user (enforced by Supabase RLS):
 * - Public / drivers receive ONLY legal_status = 'approved'
 * - Admins receive all zones (including awaiting_confirmation and not_permitted)
 * - Attendants receive approved zones + their assigned zones
 */
export async function fetchParkingZones() {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('parking_zones')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw normalizeSupabaseError(error, 'Failed to load parking zones.');
  return data ?? [];
}

export async function fetchParkingZoneById(zoneId) {
  if (!isSupabaseConfigured || !zoneId || !UUID_REGEX.test(zoneId)) return null;

  const { data, error } = await supabase
    .from('parking_zones')
    .select('*')
    .eq('id', zoneId)
    .maybeSingle();

  if (error) throw normalizeSupabaseError(error, 'Could not load parking zone.');
  return data;
}

/**
 * Checks nearby existing zones to warn about potential duplicates before submitting.
 */
export async function findNearbyDuplicateZone(latitude, longitude, proposedName = '') {
  if (!isSupabaseConfigured || latitude == null || longitude == null) return null;

  const zones = await fetchParkingZones();
  const normalizedName = proposedName.trim().toLowerCase();

  for (const zone of zones) {
    const distMeters = haversineDistanceKm(latitude, longitude, zone.latitude, zone.longitude) * 1000;
    const sameName = normalizedName.length >= 3 && zone.name.toLowerCase() === normalizedName;
    if (distMeters <= DUPLICATE_RADIUS_METERS || sameName) {
      return {
        zone,
        distanceMeters: Math.round(distMeters),
      };
    }
  }

  return null;
}

/**
 * Submits a community report through the hardened server-side RPC (authenticated drivers).
 */
export async function submitParkingReport(payload) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Connect your Supabase project to submit reports.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Please sign in with a driver account to submit a parking report.');
  }

  const { data, error } = await supabase.rpc('submit_parking_report', {
    p_zone_id: payload.zoneId || null,
    p_report_type: payload.reportType,
    p_proposed_name: payload.proposedName || null,
    p_area_landmark: payload.areaLandmark || null,
    p_latitude: payload.latitude ?? null,
    p_longitude: payload.longitude ?? null,
    p_vehicle_types: payload.vehicleTypes?.length ? payload.vehicleTypes : ['2-wheeler', '4-wheeler'],
    p_fee_type: payload.feeType || 'unknown',
    p_reported_availability: payload.reportedAvailability || 'unknown',
    p_notes: payload.notes || null,
    p_potential_duplicate_of: payload.potentialDuplicateOf || null,
  });

  if (error) throw normalizeSupabaseError(error, 'Could not submit report.');
  return data;
}

/**
 * Fetches zones actively assigned to the logged-in attendant.
 */
export async function fetchAssignedZonesForAttendant(attendantId) {
  if (!isSupabaseConfigured || !attendantId) return [];

  const { data, error } = await supabase
    .from('attendant_assignments')
    .select('id, is_active, assigned_at, zone:parking_zones(*)')
    .eq('attendant_id', attendantId)
    .eq('is_active', true);

  if (error) throw normalizeSupabaseError(error, 'Failed to load assigned zones.');
  return (data ?? []).map((row) => row.zone).filter(Boolean);
}

/**
 * Executes an atomic attendant status/capacity update + audit log via hardened RPC.
 */
export async function attendantUpdateZoneStatus({
  zoneId,
  availabilityStatus = null,
  spaceDelta = null,
  newAvailableSpaces = null,
  isTemporarilyClosed = null,
  closureReason = null,
  note = null,
}) {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase.rpc('attendant_update_zone_status', {
    p_zone_id: zoneId,
    p_availability_status: availabilityStatus,
    p_space_delta: spaceDelta,
    p_new_available_spaces: newAvailableSpaces,
    p_is_temporarily_closed: isTemporarilyClosed,
    p_closure_reason: closureReason,
    p_note: note,
  });

  if (error) throw normalizeSupabaseError(error, 'Failed to update zone status.');
  return data;
}

/**
 * Admin: fetches community reports (defaults to pending first).
 */
export async function fetchParkingReports(statusFilter = 'all') {
  if (!isSupabaseConfigured) return [];

  let query = supabase
    .from('parking_reports')
    .select('*')
    .order('created_at', { ascending: false });

  if (statusFilter !== 'all') {
    query = query.eq('moderation_status', statusFilter);
  }

  const { data, error } = await query;
  if (error) throw normalizeSupabaseError(error, 'Failed to load parking reports.');
  return data ?? [];
}

export async function adminReviewReport({ reportId, decision, rejectionReason = null, verifyInfo = false }) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.rpc('admin_review_report', {
    p_report_id: reportId,
    p_decision: decision,
    p_rejection_reason: rejectionReason,
    p_verify_info: verifyInfo,
  });

  if (error) throw normalizeSupabaseError(error, 'Failed to review report.');
  return data;
}

export async function adminUpdateLegalStatus({ zoneId, legalStatus, legalApprovalSource = null, reason = null }) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.rpc('admin_update_legal_status', {
    p_zone_id: zoneId,
    p_legal_status: legalStatus,
    p_legal_approval_source: legalApprovalSource,
    p_reason: reason,
  });

  if (error) throw normalizeSupabaseError(error, 'Failed to update legal status.');
  return data;
}

export async function adminVerifyZoneInfo({ zoneId, isVerified, reason = null }) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.rpc('admin_verify_zone_info', {
    p_zone_id: zoneId,
    p_is_verified: isVerified,
    p_reason: reason,
  });

  if (error) throw normalizeSupabaseError(error, 'Failed to update verification status.');
  return data;
}

export async function adminUpdateZoneRestrictions(zoneId, updates) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('parking_zones')
    .update({
      is_resident_only: updates.is_resident_only,
      is_emergency_restricted: updates.is_emergency_restricted,
      is_temporarily_closed: updates.is_temporarily_closed,
      closure_reason: updates.is_temporarily_closed ? updates.closure_reason || null : null,
      vehicle_restrictions: updates.vehicle_restrictions || null,
      total_capacity: updates.total_capacity === '' ? null : updates.total_capacity,
      updated_at: new Date().toISOString(),
    })
    .eq('id', zoneId)
    .select()
    .single();

  if (error) throw normalizeSupabaseError(error, 'Failed to update zone restrictions.');
  return data;
}

export async function adminFetchProfiles() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, created_at')
    .order('created_at', { ascending: false });
  if (error) throw normalizeSupabaseError(error, 'Failed to load user profiles.');
  return data ?? [];
}

export async function adminAssignAttendant({ attendantId, zoneId, assignedBy }) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('attendant_assignments')
    .upsert(
      {
        attendant_id: attendantId,
        zone_id: zoneId,
        assigned_by: assignedBy,
        is_active: true,
      },
      { onConflict: 'attendant_id,zone_id' }
    )
    .select()
    .single();

  if (error) throw normalizeSupabaseError(error, 'Failed to assign attendant.');

  await supabase.from('admin_audit_logs').insert({
    admin_id: assignedBy,
    action_type: 'assign_attendant',
    target_table: 'attendant_assignments',
    target_id: data.id,
    new_state: { attendant_id: attendantId, zone_id: zoneId, is_active: true },
    reason: 'Assigned attendant to parking zone',
  });

  return data;
}
