import { isSupabaseConfigured, supabase } from '../lib/supabase';

export async function fetchAttendantLogsForZone(zoneId, limit = 15) {
  if (!isSupabaseConfigured || !zoneId) return [];

  const { data, error } = await supabase
    .from('attendant_logs')
    .select('id, zone_id, attendant_id, previous_availability, new_availability, previous_spaces, new_spaces, note, created_at')
    .eq('zone_id', zoneId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function fetchAttendantLogsForAttendant(attendantId, limit = 20) {
  if (!isSupabaseConfigured || !attendantId) return [];

  const { data, error } = await supabase
    .from('attendant_logs')
    .select('id, zone_id, attendant_id, previous_availability, new_availability, previous_spaces, new_spaces, note, created_at')
    .eq('attendant_id', attendantId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function fetchRecentAdminAuditLogs(limit = 25) {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}
