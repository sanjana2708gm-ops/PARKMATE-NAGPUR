# PARKMATE NAGPUR — Supabase Setup Guide

## 1. Apply the Database Schema
1. Open your Supabase project dashboard → **SQL Editor**.
2. Paste the full contents of `supabase/schema.sql` and run it.
3. Verify that all tables (`profiles`, `parking_zones`, `attendant_assignments`, `parking_reports`, `report_rate_limits`, `attendant_logs`, `admin_audit_logs`) and RPCs were created without errors.

## 2. Configure Frontend Environment Variables
1. Copy `.env.example` to `.env` in the project root.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings → API**.
3. **Never** place the `service_role` key in `.env` or any frontend file.

## 3. Secure Initial Admin Setup
New accounts always default to `role = 'driver'`. To promote your first administrator:
1. Create a user via **Authentication → Users → Add user** in the Supabase Dashboard (or sign up in the app).
2. Copy that user's `UUID` (`id`).
3. Run the following in the **Supabase SQL Editor**:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE id = '<ADMIN_USER_UUID>';
   ```
4. Sign in with that account on `/admin`. From `/admin`, you can review community reports, verify zone info, separately approve `legal_status` (with `legal_approval_source`), and assign attendants to zones.

## 4. Promoting an Attendant
1. Have the attendant create an account (defaults to `driver`).
2. Promote their profile role in the SQL Editor (or via admin SQL):
   ```sql
   UPDATE public.profiles
   SET role = 'attendant'
   WHERE id = '<ATTENDANT_USER_UUID>';
   ```
3. Assign them to one or more parking zones in `/admin` (inserts into `attendant_assignments`).
