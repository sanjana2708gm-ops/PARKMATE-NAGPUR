-- =============================================================================
-- PARKMATE NAGPUR — Safe DEMO Test-Data Script (Manual Execution Only)
-- =============================================================================
-- Purpose: Inserts ONE clearly labelled DEMO parking zone for testing the
-- Admin Dashboard and RLS visibility rules without fabricating real Nagpur
-- parking locations or live availability.
--
-- Coordinates (0.0, 0.0) are neutral placeholder coordinates (not Nagpur).
-- legal_status = 'awaiting_confirmation' ensures:
--   1. Supabase RLS hides this row from anonymous users and ordinary drivers.
--   2. Driver recommendations and public map discovery never include it.
--   3. Only administrators (and explicitly assigned attendants) can view it.
-- =============================================================================

INSERT INTO public.parking_zones (
  name,
  area_landmark,
  latitude,
  longitude,
  vehicle_types,
  fee_type,
  legal_status,
  is_info_verified,
  availability_status,
  total_capacity,
  available_spaces,
  update_source,
  last_status_at,
  notes
)
VALUES (
  '[DEMO] Test Parking Zone — Not Real',
  '[DEMO] Neutral Placeholder Area (Do Not Use For Navigation)',
  0.0,
  0.0,
  ARRAY['2-wheeler', '4-wheeler'],
  'unknown',
  'awaiting_confirmation',
  false,
  'unknown',
  NULL,
  NULL,
  'none',
  NULL,
  'DEMO ONLY: Placeholder record for testing Admin Dashboard governance and RLS isolation. Delete before production.'
);

-- =============================================================================
-- Cleanup (run when finished testing):
-- DELETE FROM public.parking_zones WHERE name = '[DEMO] Test Parking Zone — Not Real';
-- =============================================================================
