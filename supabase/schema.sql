-- =============================================================================
-- PARKMATE NAGPUR — Supabase Database Schema, Constraints, RLS & Hardened RPCs
-- =============================================================================
-- All timestamps are stored as timestamptz (UTC in DB) and formatted in
-- Asia/Kolkata (IST) on the frontend.
-- Never expose the Supabase service_role key in frontend code.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES & CONSTRAINTS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  role text NOT NULL DEFAULT 'driver' CHECK (role IN ('driver', 'attendant', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.parking_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 140),
  area_landmark text NOT NULL CHECK (char_length(trim(area_landmark)) >= 2 AND char_length(area_landmark) <= 200),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),

  -- Vehicle & Fee
  vehicle_types text[] NOT NULL CHECK (cardinality(vehicle_types) > 0),
  fee_type text NOT NULL DEFAULT 'unknown' CHECK (fee_type IN ('free', 'paid', 'unknown')),
  fee_details text CHECK (fee_details IS NULL OR char_length(fee_details) <= 240),

  -- Legal Verification (strictly separate from information verification)
  legal_status text NOT NULL DEFAULT 'awaiting_confirmation'
    CHECK (legal_status IN ('awaiting_confirmation', 'approved', 'not_permitted')),
  legal_approval_source text CHECK (legal_approval_source IS NULL OR char_length(legal_approval_source) <= 300),
  legal_approved_at timestamptz,
  legal_approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- Information Verification
  is_info_verified boolean NOT NULL DEFAULT false,
  info_verified_at timestamptz,
  info_verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- Availability & Capacity
  availability_status text NOT NULL DEFAULT 'unknown'
    CHECK (availability_status IN ('plenty', 'few', 'full', 'unknown')),
  total_capacity integer CHECK (total_capacity IS NULL OR total_capacity >= 0),
  available_spaces integer CHECK (
    available_spaces IS NULL OR (
      available_spaces >= 0
      AND total_capacity IS NOT NULL
      AND available_spaces <= total_capacity
    )
  ),
  -- Keep capacity & availability consistent when exact counts exist
  CONSTRAINT chk_capacity_availability_consistency CHECK (
    available_spaces IS NULL
    OR (
      (available_spaces = 0 AND availability_status = 'full')
      OR (available_spaces > 0 AND availability_status IN ('plenty', 'few', 'unknown'))
    )
  ),
  update_source text NOT NULL DEFAULT 'none'
    CHECK (update_source IN ('community_reported', 'attendant_updated', 'none')),
  last_status_at timestamptz,

  -- Parking Restrictions
  operating_hours jsonb,
  vehicle_restrictions text CHECK (vehicle_restrictions IS NULL OR char_length(vehicle_restrictions) <= 300),
  is_resident_only boolean NOT NULL DEFAULT false,
  is_emergency_restricted boolean NOT NULL DEFAULT false,
  is_temporarily_closed boolean NOT NULL DEFAULT false,
  closure_reason text CHECK (closure_reason IS NULL OR char_length(closure_reason) <= 300),

  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendant_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attendant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  zone_id uuid NOT NULL REFERENCES public.parking_zones(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attendant_id, zone_id)
);

CREATE TABLE IF NOT EXISTS public.parking_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id uuid REFERENCES public.parking_zones(id) ON DELETE SET NULL,
  submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  report_type text NOT NULL CHECK (report_type IN ('new_zone', 'status_update', 'correction', 'closure_alert')),
  proposed_name text CHECK (proposed_name IS NULL OR char_length(proposed_name) <= 140),
  area_landmark text CHECK (area_landmark IS NULL OR char_length(area_landmark) <= 200),
  latitude double precision CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  vehicle_types text[],
  fee_type text DEFAULT 'unknown' CHECK (fee_type IN ('free', 'paid', 'unknown')),
  reported_availability text NOT NULL DEFAULT 'unknown'
    CHECK (reported_availability IN ('plenty', 'few', 'full', 'unknown')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  potential_duplicate_of uuid REFERENCES public.parking_zones(id) ON DELETE SET NULL,
  moderation_status text NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Server-side rate limit ledger (locked down; accessed only via SECURITY DEFINER RPC)
CREATE TABLE IF NOT EXISTS public.report_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_key text NOT NULL,
  is_authenticated boolean NOT NULL DEFAULT false,
  coord_bucket text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendant_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id uuid NOT NULL REFERENCES public.parking_zones(id) ON DELETE CASCADE,
  attendant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_availability text,
  new_availability text NOT NULL CHECK (new_availability IN ('plenty', 'few', 'full', 'unknown')),
  previous_spaces integer,
  new_spaces integer,
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action_type text NOT NULL CHECK (
    action_type IN (
      'verify_info',
      'approve_legal',
      'revoke_legal',
      'publish_zone',
      'approve_report',
      'reject_report',
      'assign_attendant',
      'update_restrictions'
    )
  ),
  target_table text NOT NULL,
  target_id uuid NOT NULL,
  previous_state jsonb,
  new_state jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. INDEXES
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_zones_legal_status ON public.parking_zones (legal_status);
CREATE INDEX IF NOT EXISTS idx_zones_geo ON public.parking_zones (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_zones_last_status ON public.parking_zones (last_status_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_moderation ON public.parking_reports (moderation_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_submitted_by ON public.parking_reports (submitted_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendant_assignments_user ON public.attendant_assignments (attendant_id, zone_id) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_attendant_logs_zone ON public.attendant_logs (zone_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_target ON public.admin_audit_logs (target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rate_limits_actor_time ON public.report_rate_limits (actor_key, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS (HARDENED SECURITY DEFINER)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_attendant_for_zone(p_zone_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.attendant_assignments aa ON aa.attendant_id = p.id
    WHERE p.id = auth.uid()
      AND p.role IN ('attendant', 'admin')
      AND aa.zone_id = p_zone_id
      AND aa.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_attendant_for_zone(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_attendant_for_zone(uuid) TO authenticated;

-- Auto-create profile row on auth.users sign-up (always defaults to 'driver')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    'driver'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendant_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendant_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own_name ON public.profiles;
CREATE POLICY profiles_update_own_name ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PARKING ZONES (Public/Drivers ONLY see legal_status = 'approved')
DROP POLICY IF EXISTS zones_select_policy ON public.parking_zones;
CREATE POLICY zones_select_policy ON public.parking_zones
  FOR SELECT
  USING (
    legal_status = 'approved'
    OR public.is_admin()
    OR public.is_attendant_for_zone(id)
  );

DROP POLICY IF EXISTS zones_admin_insert ON public.parking_zones;
CREATE POLICY zones_admin_insert ON public.parking_zones
  FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS zones_admin_update ON public.parking_zones;
CREATE POLICY zones_admin_update ON public.parking_zones
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS zones_admin_delete ON public.parking_zones;
CREATE POLICY zones_admin_delete ON public.parking_zones
  FOR DELETE
  USING (public.is_admin());

-- ATTENDANT ASSIGNMENTS
DROP POLICY IF EXISTS assignments_select_own_or_admin ON public.attendant_assignments;
CREATE POLICY assignments_select_own_or_admin ON public.attendant_assignments
  FOR SELECT
  USING (attendant_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS assignments_admin_manage ON public.attendant_assignments;
CREATE POLICY assignments_admin_manage ON public.attendant_assignments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PARKING REPORTS (Submitted via hardened submit_parking_report RPC; admins review)
DROP POLICY IF EXISTS reports_select_own_or_admin ON public.parking_reports;
CREATE POLICY reports_select_own_or_admin ON public.parking_reports
  FOR SELECT
  USING (
    public.is_admin()
    OR (auth.uid() IS NOT NULL AND submitted_by = auth.uid())
  );

DROP POLICY IF EXISTS reports_admin_update ON public.parking_reports;
CREATE POLICY reports_admin_update ON public.parking_reports
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- REPORT RATE LIMITS: no direct client policies (RPC only)

-- ATTENDANT LOGS (Public only for approved zones; admins & assigned attendants see their zones)
DROP POLICY IF EXISTS attendant_logs_select_policy ON public.attendant_logs;
CREATE POLICY attendant_logs_select_policy ON public.attendant_logs
  FOR SELECT
  USING (
    public.is_admin()
    OR public.is_attendant_for_zone(zone_id)
    OR EXISTS (
      SELECT 1 FROM public.parking_zones pz
      WHERE pz.id = attendant_logs.zone_id
        AND pz.legal_status = 'approved'
    )
  );

-- ADMIN AUDIT LOGS
DROP POLICY IF EXISTS admin_audit_select ON public.admin_audit_logs;
CREATE POLICY admin_audit_select ON public.admin_audit_logs
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_audit_insert ON public.admin_audit_logs;
CREATE POLICY admin_audit_insert ON public.admin_audit_logs
  FOR INSERT
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. HARDENED ATOMIC RPC FUNCTIONS
-- -----------------------------------------------------------------------------

-- A. Community Report Submission with Server-Side Rate Limiting (Anon + Auth)
CREATE OR REPLACE FUNCTION public.submit_parking_report(
  p_zone_id uuid DEFAULT NULL,
  p_report_type text DEFAULT 'new_zone',
  p_proposed_name text DEFAULT NULL,
  p_area_landmark text DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL,
  p_vehicle_types text[] DEFAULT ARRAY['2-wheeler', '4-wheeler'],
  p_fee_type text DEFAULT 'unknown',
  p_reported_availability text DEFAULT 'unknown',
  p_notes text DEFAULT NULL,
  p_potential_duplicate_of uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_headers jsonb;
  v_raw_ip text;
  v_actor_key text;
  v_is_auth boolean := false;
  v_coord_bucket text;
  v_recent_count integer;
  v_recent_coord_count integer;
  v_report_id uuid;
BEGIN
  -- Input validation
  IF p_report_type NOT IN ('new_zone', 'status_update', 'correction', 'closure_alert') THEN
    RAISE EXCEPTION 'Invalid report_type';
  END IF;

  IF p_reported_availability NOT IN ('plenty', 'few', 'full', 'unknown') THEN
    RAISE EXCEPTION 'Invalid reported_availability';
  END IF;

  IF p_fee_type NOT IN ('free', 'paid', 'unknown') THEN
    RAISE EXCEPTION 'Invalid fee_type';
  END IF;

  IF p_report_type = 'new_zone' THEN
    IF p_proposed_name IS NULL OR char_length(trim(p_proposed_name)) < 2 THEN
      RAISE EXCEPTION 'Proposed zone name is required for new zone reports';
    END IF;
    IF p_latitude IS NULL OR p_longitude IS NULL THEN
      RAISE EXCEPTION 'Valid map coordinates are required for new zone reports';
    END IF;
  END IF;

  IF p_latitude IS NOT NULL AND (p_latitude < -90 OR p_latitude > 90) THEN
    RAISE EXCEPTION 'Latitude out of range';
  END IF;

  IF p_longitude IS NOT NULL AND (p_longitude < -180 OR p_longitude > 180) THEN
    RAISE EXCEPTION 'Longitude out of range';
  END IF;

  IF p_notes IS NOT NULL AND char_length(p_notes) > 1000 THEN
    RAISE EXCEPTION 'Notes exceed 1000 characters';
  END IF;

  -- Build coordinate bucket (~110m precision) for duplicate/flood throttling
  IF p_latitude IS NOT NULL AND p_longitude IS NOT NULL THEN
    v_coord_bucket := round(p_latitude::numeric, 3)::text || ',' || round(p_longitude::numeric, 3)::text;
  ELSIF p_zone_id IS NOT NULL THEN
    v_coord_bucket := 'zone:' || p_zone_id::text;
  ELSE
    v_coord_bucket := 'general';
  END IF;

  -- Identify actor: account-based for authenticated, hashed IP for anonymous
  IF v_uid IS NOT NULL THEN
    v_is_auth := true;
    v_actor_key := 'uid:' || v_uid::text;
  ELSE
    v_is_auth := false;
    BEGIN
      v_headers := NULLIF(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN OTHERS THEN
      v_headers := '{}'::jsonb;
    END;

    v_raw_ip := COALESCE(
      NULLIF(split_part(COALESCE(v_headers ->> 'x-forwarded-for', ''), ',', 1), ''),
      NULLIF(v_headers ->> 'cf-connecting-ip', ''),
      NULLIF(v_headers ->> 'x-real-ip', ''),
      'no-ip-header'
    );

    v_actor_key := 'anon:' || encode(pg_catalog.digest(v_raw_ip, 'sha256'), 'hex');
  END IF;

  -- Prune old rate-limit entries (> 1 hour)
  DELETE FROM public.report_rate_limits WHERE created_at < now() - interval '1 hour';

  -- Enforce window rate limits (Auth: 5 / 15 min, Anon: 3 / 15 min)
  SELECT count(*) INTO v_recent_count
  FROM public.report_rate_limits
  WHERE actor_key = v_actor_key
    AND created_at >= now() - interval '15 minutes';

  IF (v_is_auth AND v_recent_count >= 5) OR (NOT v_is_auth AND v_recent_count >= 3) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before submitting another report.';
  END IF;

  -- Enforce 5-minute cooldown per same actor + coordinate/zone bucket
  SELECT count(*) INTO v_recent_coord_count
  FROM public.report_rate_limits
  WHERE actor_key = v_actor_key
    AND coord_bucket = v_coord_bucket
    AND created_at >= now() - interval '5 minutes';

  IF v_recent_coord_count >= 1 THEN
    RAISE EXCEPTION 'A report for this location was just submitted. Please wait a few minutes.';
  END IF;

  INSERT INTO public.report_rate_limits (actor_key, is_authenticated, coord_bucket)
  VALUES (v_actor_key, v_is_auth, v_coord_bucket);

  INSERT INTO public.parking_reports (
    zone_id,
    submitted_by,
    report_type,
    proposed_name,
    area_landmark,
    latitude,
    longitude,
    vehicle_types,
    fee_type,
    reported_availability,
    notes,
    potential_duplicate_of,
    moderation_status
  )
  VALUES (
    p_zone_id,
    v_uid,
    p_report_type,
    NULLIF(trim(COALESCE(p_proposed_name, '')), ''),
    NULLIF(trim(COALESCE(p_area_landmark, '')), ''),
    p_latitude,
    p_longitude,
    p_vehicle_types,
    p_fee_type,
    p_reported_availability,
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    p_potential_duplicate_of,
    'pending'
  )
  RETURNING id INTO v_report_id;

  RETURN v_report_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_parking_report(uuid, text, text, text, double precision, double precision, text[], text, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_parking_report(uuid, text, text, text, double precision, double precision, text[], text, text, text, uuid) TO anon, authenticated;

-- B. Atomic Attendant Zone Update + Audit Log
CREATE OR REPLACE FUNCTION public.attendant_update_zone_status(
  p_zone_id uuid,
  p_availability_status text DEFAULT NULL,
  p_space_delta integer DEFAULT NULL,
  p_new_available_spaces integer DEFAULT NULL,
  p_is_temporarily_closed boolean DEFAULT NULL,
  p_closure_reason text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.parking_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_zone public.parking_zones;
  v_prev_availability text;
  v_prev_spaces integer;
  v_next_spaces integer;
  v_next_status text;
  v_next_closed boolean;
  v_next_closure_reason text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;
  IF v_role IS NULL OR v_role NOT IN ('attendant', 'admin') THEN
    RAISE EXCEPTION 'Only attendants or administrators can update zone availability';
  END IF;

  IF v_role = 'attendant' AND NOT public.is_attendant_for_zone(p_zone_id) THEN
    RAISE EXCEPTION 'You are not assigned to this parking zone';
  END IF;

  SELECT * INTO v_zone
  FROM public.parking_zones
  WHERE id = p_zone_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parking zone not found';
  END IF;

  v_prev_availability := v_zone.availability_status;
  v_prev_spaces := v_zone.available_spaces;

  -- Compute next available_spaces if total_capacity is configured
  v_next_spaces := v_zone.available_spaces;
  IF v_zone.total_capacity IS NOT NULL THEN
    IF p_new_available_spaces IS NOT NULL THEN
      v_next_spaces := p_new_available_spaces;
    ELSIF p_space_delta IS NOT NULL THEN
      v_next_spaces := COALESCE(v_zone.available_spaces, 0) + p_space_delta;
    END IF;

    IF v_next_spaces IS NOT NULL THEN
      v_next_spaces := GREATEST(0, LEAST(v_zone.total_capacity, v_next_spaces));
    END IF;
  END IF;

  -- Determine next availability_status while preserving capacity consistency
  v_next_status := COALESCE(p_availability_status, v_zone.availability_status);
  IF v_next_status NOT IN ('plenty', 'few', 'full', 'unknown') THEN
    RAISE EXCEPTION 'Invalid availability_status';
  END IF;

  IF v_next_spaces IS NOT NULL THEN
    IF v_next_spaces = 0 THEN
      v_next_status := 'full';
    ELSIF v_next_status = 'full' AND v_next_spaces > 0 THEN
      -- Auto-adjust status when spaces become > 0
      IF v_zone.total_capacity > 0 AND (v_next_spaces::numeric / v_zone.total_capacity) <= 0.2 THEN
        v_next_status := 'few';
      ELSE
        v_next_status := 'plenty';
      END IF;
    ELSIF p_space_delta IS NOT NULL AND p_availability_status IS NULL AND v_zone.total_capacity > 0 THEN
      IF (v_next_spaces::numeric / v_zone.total_capacity) <= 0.2 THEN
        v_next_status := 'few';
      ELSE
        v_next_status := 'plenty';
      END IF;
    END IF;
  END IF;

  v_next_closed := COALESCE(p_is_temporarily_closed, v_zone.is_temporarily_closed);
  v_next_closure_reason := CASE
    WHEN v_next_closed THEN COALESCE(NULLIF(trim(COALESCE(p_closure_reason, '')), ''), v_zone.closure_reason)
    ELSE NULL
  END;

  UPDATE public.parking_zones
  SET
    availability_status = v_next_status,
    available_spaces = v_next_spaces,
    is_temporarily_closed = v_next_closed,
    closure_reason = v_next_closure_reason,
    update_source = 'attendant_updated',
    last_status_at = now(),
    updated_at = now()
  WHERE id = p_zone_id
  RETURNING * INTO v_zone;

  INSERT INTO public.attendant_logs (
    zone_id,
    attendant_id,
    previous_availability,
    new_availability,
    previous_spaces,
    new_spaces,
    note
  )
  VALUES (
    p_zone_id,
    v_uid,
    v_prev_availability,
    v_next_status,
    v_prev_spaces,
    v_next_spaces,
    NULLIF(trim(COALESCE(p_note, '')), '')
  );

  RETURN v_zone;
END;
$$;

REVOKE ALL ON FUNCTION public.attendant_update_zone_status(uuid, text, integer, integer, boolean, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.attendant_update_zone_status(uuid, text, integer, integer, boolean, text, text) TO authenticated;

-- C. Admin: Review Pending Report (Approve/Publish as awaiting_confirmation OR Reject)
CREATE OR REPLACE FUNCTION public.admin_review_report(
  p_report_id uuid,
  p_decision text,
  p_rejection_reason text DEFAULT NULL,
  p_verify_info boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_report public.parking_reports;
  v_zone_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid moderation decision';
  END IF;

  SELECT * INTO v_report FROM public.parking_reports WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF v_report.moderation_status <> 'pending' THEN
    RAISE EXCEPTION 'Report has already been reviewed';
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.parking_reports
    SET
      moderation_status = 'rejected',
      reviewed_by = v_uid,
      reviewed_at = now(),
      rejection_reason = NULLIF(trim(COALESCE(p_rejection_reason, '')), '')
    WHERE id = p_report_id;

    INSERT INTO public.admin_audit_logs (admin_id, action_type, target_table, target_id, previous_state, new_state, reason)
    VALUES (
      v_uid,
      'reject_report',
      'parking_reports',
      p_report_id,
      jsonb_build_object('moderation_status', 'pending'),
      jsonb_build_object('moderation_status', 'rejected'),
      p_rejection_reason
    );
    RETURN NULL;
  END IF;

  -- Approve report
  IF v_report.report_type = 'new_zone' THEN
    -- Publishing a zone NEVER automatically marks it legally approved
    INSERT INTO public.parking_zones (
      name,
      area_landmark,
      latitude,
      longitude,
      vehicle_types,
      fee_type,
      legal_status,
      is_info_verified,
      info_verified_at,
      info_verified_by,
      availability_status,
      update_source,
      last_status_at,
      notes
    )
    VALUES (
      COALESCE(v_report.proposed_name, 'Unnamed Zone'),
      COALESCE(v_report.area_landmark, 'Nagpur'),
      v_report.latitude,
      v_report.longitude,
      COALESCE(v_report.vehicle_types, ARRAY['2-wheeler', '4-wheeler']),
      COALESCE(v_report.fee_type, 'unknown'),
      'awaiting_confirmation',
      p_verify_info,
      CASE WHEN p_verify_info THEN now() ELSE NULL END,
      CASE WHEN p_verify_info THEN v_uid ELSE NULL END,
      v_report.reported_availability,
      'community_reported',
      now(),
      v_report.notes
    )
    RETURNING id INTO v_zone_id;

    INSERT INTO public.admin_audit_logs (admin_id, action_type, target_table, target_id, new_state, reason)
    VALUES (
      v_uid,
      'publish_zone',
      'parking_zones',
      v_zone_id,
      jsonb_build_object('legal_status', 'awaiting_confirmation', 'is_info_verified', p_verify_info, 'from_report_id', p_report_id),
      'Published from community report (awaiting legal confirmation)'
    );
  ELSE
    v_zone_id := v_report.zone_id;
    IF v_zone_id IS NOT NULL THEN
      UPDATE public.parking_zones
      SET
        availability_status = CASE
          WHEN available_spaces = 0 THEN 'full'
          ELSE v_report.reported_availability
        END,
        is_temporarily_closed = CASE
          WHEN v_report.report_type = 'closure_alert' THEN true
          ELSE is_temporarily_closed
        END,
        closure_reason = CASE
          WHEN v_report.report_type = 'closure_alert' THEN COALESCE(v_report.notes, closure_reason)
          ELSE closure_reason
        END,
        update_source = 'community_reported',
        last_status_at = now(),
        updated_at = now()
      WHERE id = v_zone_id;
    END IF;

    INSERT INTO public.admin_audit_logs (admin_id, action_type, target_table, target_id, previous_state, new_state, reason)
    VALUES (
      v_uid,
      'approve_report',
      'parking_reports',
      p_report_id,
      jsonb_build_object('moderation_status', 'pending'),
      jsonb_build_object('moderation_status', 'approved', 'zone_id', v_zone_id),
      'Approved community status/correction report'
    );
  END IF;

  UPDATE public.parking_reports
  SET
    moderation_status = 'approved',
    reviewed_by = v_uid,
    reviewed_at = now()
  WHERE id = p_report_id;

  RETURN v_zone_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_report(uuid, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_report(uuid, text, text, boolean) TO authenticated;

-- D. Admin: Separate Legal Status Approval / Revocation
CREATE OR REPLACE FUNCTION public.admin_update_legal_status(
  p_zone_id uuid,
  p_legal_status text,
  p_legal_approval_source text DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS public.parking_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prev public.parking_zones;
  v_next public.parking_zones;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required';
  END IF;

  IF p_legal_status NOT IN ('awaiting_confirmation', 'approved', 'not_permitted') THEN
    RAISE EXCEPTION 'Invalid legal_status';
  END IF;

  IF p_legal_status = 'approved' AND (p_legal_approval_source IS NULL OR char_length(trim(p_legal_approval_source)) < 3) THEN
    RAISE EXCEPTION 'Legal approval source is required to approve a zone';
  END IF;

  SELECT * INTO v_prev FROM public.parking_zones WHERE id = p_zone_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parking zone not found';
  END IF;

  UPDATE public.parking_zones
  SET
    legal_status = p_legal_status,
    legal_approval_source = CASE
      WHEN p_legal_status = 'approved' THEN trim(p_legal_approval_source)
      ELSE NULL
    END,
    legal_approved_at = CASE
      WHEN p_legal_status = 'approved' THEN now()
      ELSE NULL
    END,
    legal_approved_by = CASE
      WHEN p_legal_status = 'approved' THEN v_uid
      ELSE NULL
    END,
    updated_at = now()
  WHERE id = p_zone_id
  RETURNING * INTO v_next;

  INSERT INTO public.admin_audit_logs (admin_id, action_type, target_table, target_id, previous_state, new_state, reason)
  VALUES (
    v_uid,
    CASE WHEN p_legal_status = 'approved' THEN 'approve_legal' ELSE 'revoke_legal' END,
    'parking_zones',
    p_zone_id,
    jsonb_build_object('legal_status', v_prev.legal_status, 'legal_approval_source', v_prev.legal_approval_source),
    jsonb_build_object('legal_status', v_next.legal_status, 'legal_approval_source', v_next.legal_approval_source),
    p_reason
  );

  RETURN v_next;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_legal_status(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_legal_status(uuid, text, text, text) TO authenticated;

-- E. Admin: Verify Zone Information (does NOT alter legal_status)
CREATE OR REPLACE FUNCTION public.admin_verify_zone_info(
  p_zone_id uuid,
  p_is_verified boolean,
  p_reason text DEFAULT NULL
)
RETURNS public.parking_zones
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prev public.parking_zones;
  v_next public.parking_zones;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required';
  END IF;

  SELECT * INTO v_prev FROM public.parking_zones WHERE id = p_zone_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parking zone not found';
  END IF;

  UPDATE public.parking_zones
  SET
    is_info_verified = p_is_verified,
    info_verified_at = CASE WHEN p_is_verified THEN now() ELSE NULL END,
    info_verified_by = CASE WHEN p_is_verified THEN v_uid ELSE NULL END,
    updated_at = now()
  WHERE id = p_zone_id
  RETURNING * INTO v_next;

  INSERT INTO public.admin_audit_logs (admin_id, action_type, target_table, target_id, previous_state, new_state, reason)
  VALUES (
    v_uid,
    'verify_info',
    'parking_zones',
    p_zone_id,
    jsonb_build_object('is_info_verified', v_prev.is_info_verified),
    jsonb_build_object('is_info_verified', v_next.is_info_verified),
    p_reason
  );

  RETURN v_next;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_verify_zone_info(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_verify_zone_info(uuid, boolean, text) TO authenticated;
