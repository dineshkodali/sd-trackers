-- =====================================================================
-- SD Operations - Supabase Database Schema
--
-- NON-DESTRUCTIVE and IDEMPOTENT. This script is executed on every server
-- boot (server/migrate.ts) and by POST /api/db/migrate, so it must be safe to
-- run any number of times against a database that already holds live data:
--
--   * tables are only ever CREATE ... IF NOT EXISTS - never dropped;
--   * new columns are added with ADD COLUMN IF NOT EXISTS and are nullable;
--   * triggers, policies and functions are replaced in place.
--
-- The previous version of this file began with DROP TABLE ... CASCADE for
-- every table, which would have erased all operational data on each restart
-- wherever the Postgres port was reachable.
--
-- The whole script runs inside one transaction (see server/migrate.ts), so a
-- failure part-way leaves the database exactly as it was.
-- =====================================================================

-- Auto-update updated_at timestamp trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- PART 1: CORE TABLES (existing - definitions unchanged)
-- =====================================================================

-- 1. User Profiles (synchronized with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  role TEXT DEFAULT 'Staff',
  assigned_site TEXT DEFAULT 'All Sites',
  status TEXT DEFAULT 'Active',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Properties & Sites
CREATE TABLE IF NOT EXISTS public.sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pid TEXT,
  address TEXT,
  city TEXT,
  total_rooms INTEGER DEFAULT 0,
  active_residents INTEGER DEFAULT 0,
  status TEXT DEFAULT 'Operational',
  manager_name TEXT,
  manager_email TEXT,
  manager_phone TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. User Groups
CREATE TABLE IF NOT EXISTS public.user_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  assigned_property TEXT,
  assigned_properties TEXT[],
  user_ids TEXT[],
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Property User Assignments (User <-> Property mapping)
CREATE TABLE IF NOT EXISTS public.property_user_assignments (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT,
  user_name TEXT,
  group_id TEXT,
  group_name TEXT,
  property_id TEXT REFERENCES public.sites(id) ON DELETE CASCADE,
  property_name TEXT,
  role TEXT DEFAULT 'Staff',
  assigned_properties TEXT[],
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Laundry Logs (resident intake + weekly/monthly property logs)
CREATE TABLE IF NOT EXISTS public.laundry_logs (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  site TEXT NOT NULL,
  room_no TEXT,
  resident_name TEXT,
  ref TEXT,
  date TEXT,
  tokens_issued INTEGER DEFAULT 0,
  bag_count INTEGER DEFAULT 0,
  dirty_laundry_sent INTEGER DEFAULT 0,
  clean_laundry_returned INTEGER DEFAULT 0,
  discrepancies TEXT,
  discrepancy_count INTEGER DEFAULT 0,
  remarks_actions_taken TEXT,
  status TEXT DEFAULT 'Queued',
  staff_initials TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Hot Food Logs (meal deliveries + weekly vendor buffet matrices)
CREATE TABLE IF NOT EXISTS public.hot_food_logs (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  site TEXT NOT NULL,
  date TEXT,
  meal_type TEXT,
  vendor_name TEXT,
  supplier_name TEXT,
  meals_delivered INTEGER DEFAULT 0,
  temperature_c NUMERIC,
  quality_check TEXT DEFAULT 'Pass',
  staff_name TEXT,
  staff_signoff TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Trails
CREATE TABLE IF NOT EXISTS public.audit_trails (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  "user" TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  role TEXT,
  action TEXT,
  details TEXT,
  site TEXT,
  entity_type TEXT,
  entity_id TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Safeguarding Referrals
CREATE TABLE IF NOT EXISTS public.referrals (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  su_name TEXT NOT NULL,
  su_port_reference TEXT,
  port_ref TEXT,
  room_number TEXT,
  date_referred TEXT,
  referral_type TEXT,
  reason TEXT,
  status TEXT DEFAULT 'Pending Review',
  priority TEXT DEFAULT 'Medium',
  actions_taken TEXT,
  assigned_to TEXT,
  notes TEXT,
  follow_up_date TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Vulnerable Service Users
CREATE TABLE IF NOT EXISTS public.vulnerable_residents (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  su_name TEXT NOT NULL,
  su_port_reference TEXT,
  room_or_flat_no TEXT,
  vulnerability_category TEXT,
  risk_level TEXT DEFAULT 'Medium',
  description TEXT,
  care_plan TEXT,
  emergency_contact TEXT,
  medical_notes TEXT,
  status TEXT DEFAULT 'Active',
  last_review_date TEXT,
  next_review_date TEXT,
  flagged_by TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Challenging Behaviour Incidents
CREATE TABLE IF NOT EXISTS public.challenging_behavior (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  name TEXT NOT NULL,
  port_ref TEXT,
  room_or_flat_no TEXT,
  date_of_incident TEXT,
  type_of_issue TEXT,
  risk_to_others TEXT,
  description TEXT,
  police_involved BOOLEAN DEFAULT FALSE,
  police_cad_number TEXT,
  warning_issued BOOLEAN DEFAULT FALSE,
  warning_level TEXT,
  actions_taken TEXT,
  status TEXT DEFAULT 'Open',
  logged_by TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Maintenance & Defects
CREATE TABLE IF NOT EXISTS public.maintenance_records (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  room_or_area TEXT,
  defect_status TEXT DEFAULT 'Reported',
  description TEXT,
  contractor TEXT,
  contractor_quote NUMERIC DEFAULT 0,
  priority TEXT DEFAULT 'Routine',
  reported_date TEXT,
  completion_date TEXT,
  sign_off_status TEXT DEFAULT 'Pending',
  notes TEXT,
  category TEXT,
  reported_by TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. SPCD Case Tracker
CREATE TABLE IF NOT EXISTS public.spcd_records (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  su_name TEXT NOT NULL,
  su_port_reference TEXT,
  check_type TEXT,
  status TEXT DEFAULT 'Valid',
  declaration_date TEXT,
  officer_name TEXT,
  verified BOOLEAN DEFAULT TRUE,
  comments TEXT,
  expires_date TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Escalations
CREATE TABLE IF NOT EXISTS public.escalations (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT,
  severity TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Open',
  description TEXT,
  reported_by TEXT,
  assigned_to TEXT,
  resolution_notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Documents
CREATE TABLE IF NOT EXISTS public.documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT,
  site TEXT,
  file_url TEXT,
  file_size TEXT,
  uploaded_by TEXT,
  uploaded_date TEXT,
  version TEXT DEFAULT '1.0',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. Data Change Requests
CREATE TABLE IF NOT EXISTS public.data_change_requests (
  id TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  action_type TEXT,
  requested_by TEXT,
  site TEXT,
  status TEXT DEFAULT 'Pending',
  payload JSONB,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. Password Audit Logs
CREATE TABLE IF NOT EXISTS public.password_audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  admin_email TEXT,
  target_email TEXT,
  target_user_id TEXT,
  action TEXT,
  status TEXT,
  error TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 17. Email Notification Rules
CREATE TABLE IF NOT EXISTS public.email_notification_rules (
  id TEXT PRIMARY KEY,
  event_code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  enabled BOOLEAN DEFAULT true,
  min_severity TEXT DEFAULT 'All',
  recipient_roles JSONB DEFAULT '[]'::jsonb,
  custom_recipients JSONB DEFAULT '[]'::jsonb,
  custom_cc JSONB DEFAULT '[]'::jsonb,
  subject_template TEXT,
  include_metadata BOOLEAN DEFAULT true,
  last_dispatched_at TIMESTAMPTZ,
  dispatch_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 18. Email Notification Delivery Logs
CREATE TABLE IF NOT EXISTS public.email_notification_logs (
  id TEXT PRIMARY KEY,
  rule_id TEXT,
  event_code TEXT NOT NULL,
  module TEXT NOT NULL,
  subject TEXT NOT NULL,
  recipients JSONB DEFAULT '[]'::jsonb,
  site TEXT,
  status TEXT DEFAULT 'delivered',
  error_message TEXT,
  entity_id TEXT,
  payload_summary TEXT,
  dispatched_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================================
-- PART 2: TABLES FOR MODULES THAT PREVIOUSLY LIVED ONLY IN BROWSER STORAGE
--
-- Every row carries typed columns for reporting and SQL queries, plus a
-- `data` JSONB copy of the full application record so that no field -
-- including administrator-defined custom columns - is lost on a round trip.
-- =====================================================================

-- 19. Public Transport Approvals
CREATE TABLE IF NOT EXISTS public.public_transport_records (
  id TEXT PRIMARY KEY,
  approval_urn TEXT,
  su_names TEXT,
  port_refs TEXT,
  accommodation_address TEXT,
  site_name TEXT,
  appointment_date TEXT,
  appointment_time TEXT,
  appointment_location TEXT,
  distance_miles NUMERIC,
  mode_of_transport TEXT,
  exceptional_circumstances TEXT,
  status TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 20. SD-Compliance Certificates & Contracts
CREATE TABLE IF NOT EXISTS public.compliance_records (
  id TEXT PRIMARY KEY,
  sr_no INTEGER,
  compliance_type TEXT,
  contractor_name TEXT,
  contractor_key_contact TEXT,
  contractor_email TEXT,
  issued_date TEXT,
  expiry_date TEXT,
  status TEXT,
  action_taken TEXT,
  previous_contractor TEXT,
  site_name TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 21. GP Appointments
CREATE TABLE IF NOT EXISTS public.gp_appointments (
  id TEXT PRIMARY KEY,
  room_no TEXT,
  port_reference TEXT,
  referral_sent_on TEXT,
  appointment_date TEXT,
  time_of_gp TEXT,
  comments TEXT,
  status TEXT,
  site_name TEXT,
  su_name TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 22. RFA Welfare Checks
CREATE TABLE IF NOT EXISTS public.rfa_welfare_checks (
  id TEXT PRIMARY KEY,
  date TEXT,
  site_name TEXT,
  room_or_flat_no TEXT,
  name TEXT,
  dob TEXT,
  group_name TEXT,
  gender TEXT,
  port_or_nass_ref TEXT,
  vulnerability TEXT,
  action_taken TEXT,
  mh_ticket TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 23. Dispersal Sheet
CREATE TABLE IF NOT EXISTS public.dispersal_records (
  id TEXT PRIMARY KEY,
  sno INTEGER,
  site_name TEXT,
  date_received TEXT,
  su_port_nass_ref TEXT,
  reason_for_departure TEXT,
  flat_room_number TEXT,
  dispersal_date TEXT,
  date_letter_handed_to_su TEXT,
  ia_exit_briefing_completed TEXT,
  ho_dispersal_letter_received TEXT,
  travelled TEXT,
  date_left_property TEXT,
  incident_warning_completed TEXT,
  reason_failed_to_travel TEXT,
  second_dispersal_date TEXT,
  date_second_letter_handed TEXT,
  second_ia_exit_briefing_completed TEXT,
  second_dispersal_travelled TEXT,
  second_date_left_property TEXT,
  second_incident_warning_completed TEXT,
  reason_failed_to_travel_second TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 24. Booklets to be Collected
CREATE TABLE IF NOT EXISTS public.booklet_collections (
  id TEXT PRIMARY KEY,
  hotel_name TEXT,
  agent_name TEXT,
  booklet_type TEXT,
  language TEXT,
  number_for_collection INTEGER,
  collected_booklets INTEGER,
  booklets_received INTEGER,
  status TEXT,
  notes TEXT,
  last_updated TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 25. SD VCS Support Agencies
CREATE TABLE IF NOT EXISTS public.vcs_agencies (
  id TEXT PRIMARY KEY,
  hotel_name TEXT,
  agency_name TEXT,
  category TEXT,
  services_provided TEXT,
  contact_person TEXT,
  contact_number TEXT,
  email TEXT,
  address TEXT,
  notes TEXT,
  is_verified BOOLEAN,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 26. Field Options & Master Setup (dropdown vocabularies)
CREATE TABLE IF NOT EXISTS public.field_options (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  label TEXT,
  value TEXT,
  color TEXT,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  is_system BOOLEAN DEFAULT FALSE,
  sort_order INTEGER DEFAULT 0,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 27. Role Permissions (RBAC matrix - one row per role, id = role name)
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  can_view_all_properties BOOLEAN DEFAULT FALSE,
  can_create_records BOOLEAN DEFAULT FALSE,
  can_edit_records BOOLEAN DEFAULT FALSE,
  can_delete_records BOOLEAN DEFAULT FALSE,
  can_archive_restore BOOLEAN DEFAULT FALSE,
  can_export_data BOOLEAN DEFAULT FALSE,
  can_manage_properties BOOLEAN DEFAULT FALSE,
  can_manage_files BOOLEAN DEFAULT FALSE,
  can_manage_users BOOLEAN DEFAULT FALSE,
  can_manage_settings BOOLEAN DEFAULT FALSE,
  can_manage_finance BOOLEAN DEFAULT FALSE,
  can_manage_su_users BOOLEAN DEFAULT TRUE,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 28. Application Settings (key/value; id 'global' holds system preferences)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY,
  value JSONB,
  updated_by TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 29. Table Schemas (administrator-defined column layouts per module)
CREATE TABLE IF NOT EXISTS public.table_schemas (
  id TEXT PRIMARY KEY,
  module_key TEXT NOT NULL,
  columns JSONB,
  updated_by TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 30. IR Tracker (Incident Reports)
CREATE TABLE IF NOT EXISTS public.ir_records (
  id TEXT PRIMARY KEY,
  site TEXT,
  date TEXT,
  su_name TEXT,
  port_ref TEXT,
  ir_summary TEXT,
  incident_time TEXT,
  in_for_1st_review TEXT,
  ct_1st_review TEXT,
  in_for_2nd_review TEXT,
  ct_2nd_review TEXT,
  submitted_to_crh TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 31. Food Wastage Records
CREATE TABLE IF NOT EXISTS public.food_wastage_records (
  id TEXT PRIMARY KEY,
  site TEXT,
  date TEXT,
  meal_type TEXT,
  food_wastage TEXT,
  quantity TEXT,
  unit TEXT,
  items JSONB DEFAULT '[]'::jsonb,
  comments TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 32. Daily Register Rooms (Room List & Static Inventory)
CREATE TABLE IF NOT EXISTS public.daily_register_rooms (
  id TEXT PRIMARY KEY,
  hotel TEXT,
  room_no TEXT,
  floor TEXT,
  room_type TEXT,
  current_max_occupancy INT DEFAULT 0,
  current_occupancy INT DEFAULT 0,
  su_cohort TEXT,
  bedspaces_available INT DEFAULT 0,
  void_bedspaces INT DEFAULT 0,
  void_reason TEXT,
  size_sqm NUMERIC,
  max_room_type TEXT,
  potential_max_capacity INT DEFAULT 0,
  steps_to_increase_capacity TEXT,
  room_category TEXT NOT NULL DEFAULT 'Standard', -- added by migration 029
  interconnect_group TEXT,                        -- added by migration 029
  date TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 33. Daily Register Records (Occupancy & Resident Roster)
CREATE TABLE IF NOT EXISTS public.daily_register_records (
  id TEXT PRIMARY KEY,
  hotel TEXT,
  room_no TEXT,
  floor TEXT,
  room_makeup TEXT,
  single_bed INT DEFAULT 0,
  double_bed INT DEFAULT 0,
  single_bunk INT DEFAULT 0,
  double_bunk INT DEFAULT 0,
  cot INT DEFAULT 0,
  su_makeup TEXT,
  port_ref TEXT,
  name TEXT,
  check_in_date TEXT,
  contact_no TEXT,
  email TEXT,
  dob TEXT,
  age INT,
  age_group TEXT,
  nationality TEXT,
  language TEXT,
  gender TEXT,
  aspen_card TEXT, -- added by migration 029
  su_comments TEXT,
  available_to_book TEXT DEFAULT 'No',
  is_void TEXT DEFAULT 'No',
  void_reason TEXT,
  maintenance_date_from TEXT,
  allocation_to_be_reviewed TEXT DEFAULT 'No',
  occupied TEXT DEFAULT 'Yes',
  register_date TEXT,
  daily_occupancy JSONB DEFAULT '{}'::jsonb,
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 34. New Arrivals Records
CREATE TABLE IF NOT EXISTS public.new_arrivals_records (
  id TEXT PRIMARY KEY,
  port_reference TEXT,
  name TEXT,
  dob TEXT,
  country TEXT,
  language TEXT,
  contact_number TEXT,
  hotel TEXT,
  room TEXT,
  email TEXT,
  aspen_card TEXT,
  status TEXT DEFAULT 'Arrived',
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.new_arrivals_records ADD COLUMN IF NOT EXISTS check_in_date TEXT;

-- 35. Eviction Records
CREATE TABLE IF NOT EXISTS public.eviction_records (
  id TEXT PRIMARY KEY,
  hotel TEXT,
  room_no TEXT,
  port_ref TEXT,
  su_name TEXT,
  notice_date TEXT,
  eviction_date TEXT,
  eviction_reason TEXT,
  status TEXT DEFAULT 'Notice Issued',
  notes TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================================
-- PART 3: ADDITIVE COLUMNS ON EXISTING TABLES
-- Full-fidelity record copy. Nullable, so existing rows are unaffected and
-- keep reading through their typed columns until they are next saved.
-- =====================================================================
ALTER TABLE public.referrals                 ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.vulnerable_residents      ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.challenging_behavior      ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.maintenance_records       ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.spcd_records              ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.sites                     ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.laundry_logs              ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.hot_food_logs             ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.escalations               ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.documents                 ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.user_groups               ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.data_change_requests      ADD COLUMN IF NOT EXISTS data JSONB;
ALTER TABLE public.property_user_assignments ADD COLUMN IF NOT EXISTS data JSONB;

-- Audit rows name the module and the human-readable subject explicitly, so an
-- entry is never left without a link to the record it describes (BUG-026).
ALTER TABLE public.audit_trails ADD COLUMN IF NOT EXISTS module TEXT;
ALTER TABLE public.audit_trails ADD COLUMN IF NOT EXISTS target_label TEXT;

-- =====================================================================
-- PART 4: PROFILE CREATION TRIGGER ON AUTH.USERS INSERT
--
-- The role is read from raw_app_meta_data, which only the service role can
-- set. It was previously read from raw_user_meta_data, which the person
-- signing up controls - with public sign-up enabled, anyone could register
-- as 'Super Admin'. Accounts that were not provisioned by an administrator
-- are created Inactive and cannot transact until an administrator activates
-- them. Administrator-created accounts are upserted to Active by
-- POST /api/auth/signup immediately after creation.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  granted_role TEXT := NULLIF(NEW.raw_app_meta_data->>'role', '');
BEGIN
  INSERT INTO public.profiles (id, email, name, role, assigned_site, status, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'name', ''), SPLIT_PART(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(granted_role, 'Staff'),
    COALESCE(NULLIF(NEW.raw_app_meta_data->>'assigned_site', ''), 'Pending Assignment'),
    CASE WHEN granted_role IS NULL THEN 'Inactive' ELSE 'Active' END,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================================
-- PART 5: UPDATED_AT TRIGGERS (replaced in place)
-- =====================================================================
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'sites', 'user_groups', 'property_user_assignments', 'laundry_logs',
    'hot_food_logs', 'audit_trails', 'referrals', 'vulnerable_residents',
    'challenging_behavior', 'maintenance_records', 'spcd_records', 'escalations',
    'documents', 'data_change_requests', 'password_audit_logs', 'email_notification_rules',
    'public_transport_records', 'compliance_records', 'gp_appointments', 'rfa_welfare_checks',
    'dispersal_records', 'booklet_collections', 'vcs_agencies', 'field_options',
    'role_permissions', 'app_settings', 'table_schemas', 'ir_records',
    'food_wastage_records', 'daily_register_rooms', 'daily_register_records', 'new_arrivals_records', 'eviction_records'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_updated_at', t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column()',
      'trg_' || t || '_updated_at', t
    );
  END LOOP;
END $$;

-- Triggers created by earlier versions of this script under different names.
DROP TRIGGER IF EXISTS trg_prop_user_assignments_updated_at ON public.property_user_assignments;
DROP TRIGGER IF EXISTS trg_vulnerable_updated_at ON public.vulnerable_residents;
DROP TRIGGER IF EXISTS trg_challenging_updated_at ON public.challenging_behavior;
DROP TRIGGER IF EXISTS trg_maintenance_updated_at ON public.maintenance_records;
DROP TRIGGER IF EXISTS trg_spcd_updated_at ON public.spcd_records;

-- =====================================================================
-- PART 6: PERFORMANCE INDEXES
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_sites_name ON public.sites(name);
CREATE INDEX IF NOT EXISTS idx_laundry_logs_site ON public.laundry_logs(site);
CREATE INDEX IF NOT EXISTS idx_hot_food_logs_site ON public.hot_food_logs(site);
CREATE INDEX IF NOT EXISTS idx_audit_trails_timestamp ON public.audit_trails(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_trails_user_id ON public.audit_trails(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_trails_entity ON public.audit_trails(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_prop_user_assign_user ON public.property_user_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_referrals_site ON public.referrals(site);
CREATE INDEX IF NOT EXISTS idx_vulnerable_site ON public.vulnerable_residents(site);
CREATE INDEX IF NOT EXISTS idx_challenging_site ON public.challenging_behavior(site);
CREATE INDEX IF NOT EXISTS idx_maintenance_site ON public.maintenance_records(site);
CREATE INDEX IF NOT EXISTS idx_spcd_site ON public.spcd_records(site_name);
CREATE INDEX IF NOT EXISTS idx_escalations_site ON public.escalations(site);
CREATE INDEX IF NOT EXISTS idx_notif_rules_module ON public.email_notification_rules(module);
CREATE INDEX IF NOT EXISTS idx_notif_logs_event ON public.email_notification_logs(event_code);
CREATE INDEX IF NOT EXISTS idx_notif_logs_dispatched ON public.email_notification_logs(dispatched_at DESC);
CREATE INDEX IF NOT EXISTS idx_transport_site ON public.public_transport_records(site_name);
CREATE INDEX IF NOT EXISTS idx_compliance_site ON public.compliance_records(site_name);
CREATE INDEX IF NOT EXISTS idx_compliance_expiry ON public.compliance_records(expiry_date);
CREATE INDEX IF NOT EXISTS idx_gp_site ON public.gp_appointments(site_name);
CREATE INDEX IF NOT EXISTS idx_rfa_site ON public.rfa_welfare_checks(site_name);
CREATE INDEX IF NOT EXISTS idx_dispersal_site ON public.dispersal_records(site_name);
CREATE INDEX IF NOT EXISTS idx_booklets_hotel ON public.booklet_collections(hotel_name);
CREATE INDEX IF NOT EXISTS idx_vcs_hotel ON public.vcs_agencies(hotel_name);
CREATE INDEX IF NOT EXISTS idx_field_options_category ON public.field_options(category, sort_order);
CREATE INDEX IF NOT EXISTS idx_ir_site ON public.ir_records(site);
CREATE INDEX IF NOT EXISTS idx_ir_date ON public.ir_records(date);
CREATE INDEX IF NOT EXISTS idx_ir_su_name ON public.ir_records(su_name);
CREATE INDEX IF NOT EXISTS idx_food_wastage_site ON public.food_wastage_records(site);
CREATE INDEX IF NOT EXISTS idx_food_wastage_date ON public.food_wastage_records(date);
CREATE INDEX IF NOT EXISTS idx_food_wastage_meal_type ON public.food_wastage_records(meal_type);
CREATE INDEX IF NOT EXISTS idx_reg_rooms_hotel ON public.daily_register_rooms(hotel);
CREATE INDEX IF NOT EXISTS idx_reg_rooms_room_no ON public.daily_register_rooms(room_no);
CREATE INDEX IF NOT EXISTS idx_reg_records_hotel ON public.daily_register_records(hotel);
CREATE INDEX IF NOT EXISTS idx_reg_records_room_no ON public.daily_register_records(room_no);
CREATE INDEX IF NOT EXISTS idx_reg_records_port_ref ON public.daily_register_records(port_ref);
CREATE INDEX IF NOT EXISTS idx_arrivals_hotel ON public.new_arrivals_records(hotel);
CREATE INDEX IF NOT EXISTS idx_arrivals_port_ref ON public.new_arrivals_records(port_reference);
CREATE INDEX IF NOT EXISTS idx_evictions_hotel ON public.eviction_records(hotel);
CREATE INDEX IF NOT EXISTS idx_evictions_port_ref ON public.eviction_records(port_ref);

-- =====================================================================
-- PART 7: ROW LEVEL SECURITY
--
-- All application data is read and written by the Express server using the
-- service role, which enforces authentication, attribution and the audit
-- trail. Browsers never need direct table access; the only direct query a
-- browser makes is reading its own profile after signing in.
--
-- Earlier migrations granted the anon role (whose key ships in the browser
-- bundle) full access to several tables, and granted every authenticated
-- account - which, with public sign-up enabled, means anyone - full CRUD on
-- every table. Every existing policy on these tables is therefore dropped and
-- replaced with the minimal set below.
-- =====================================================================
DO $$
DECLARE
  app_tables TEXT[] := ARRAY[
    'profiles', 'sites', 'user_groups', 'property_user_assignments', 'laundry_logs',
    'hot_food_logs', 'audit_trails', 'referrals', 'vulnerable_residents',
    'challenging_behavior', 'maintenance_records', 'spcd_records', 'escalations',
    'documents', 'data_change_requests', 'password_audit_logs', 'email_notification_rules',
    'email_notification_logs', 'public_transport_records', 'compliance_records',
    'gp_appointments', 'rfa_welfare_checks', 'dispersal_records', 'booklet_collections',
    'vcs_agencies', 'field_options', 'role_permissions', 'app_settings', 'table_schemas',
    'ir_records', 'food_wastage_records', 'daily_register_rooms', 'daily_register_records',
    'new_arrivals_records', 'eviction_records',
    -- legacy tables from 001_modules_migration.sql, kept for their data but locked down
    'audit_logs', 'food_records', 'laundry_records'
  ];
  t TEXT;
  p RECORD;
BEGIN
  FOREACH t IN ARRAY app_tables
  LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      CONTINUE;
    END IF;

    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, t);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      'service_role_all_' || t, t
    );
  END LOOP;
END $$;

-- A signed-in user may read exactly one row: their own profile.
-- Ensure all operational tables have dedicated attachments and generated file link columns
DO $$
DECLARE
  operational_tables TEXT[] := ARRAY[
    'referrals', 'vulnerable_residents', 'challenging_behavior', 'maintenance_records',
    'spcd_records', 'sites', 'laundry_logs', 'hot_food_logs', 'escalations', 'documents',
    'data_change_requests', 'public_transport_records', 'compliance_records', 'gp_appointments',
    'rfa_welfare_checks', 'dispersal_records', 'booklet_collections', 'vcs_agencies', 'ir_records',
    'food_wastage_records', 'daily_register_rooms', 'daily_register_records', 'new_arrivals_records', 'eviction_records'
  ];
  t TEXT;
BEGIN
  FOREACH t IN ARRAY operational_tables
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT ''[]''::jsonb', t);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS attachment_url TEXT', t);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS file_url TEXT', t);
    END IF;
  END LOOP;
END $$;

-- =====================================================================
-- PART 7B: STATUS PAGE MONITORING (see db/migrations/003_status_monitoring.sql)
--
-- Uptime roll-up, incidents, incident timelines and maintenance windows for
-- the public status page. Written only by the server's status monitor
-- (service role); the page reads a sanitised snapshot from GET /api/status.
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.status_daily (
  service_id TEXT NOT NULL,
  day DATE NOT NULL,
  checks_total INT NOT NULL DEFAULT 0,
  checks_operational INT NOT NULL DEFAULT 0,
  checks_degraded INT NOT NULL DEFAULT 0,
  checks_partial INT NOT NULL DEFAULT 0,
  checks_major INT NOT NULL DEFAULT 0,
  checks_maintenance INT NOT NULL DEFAULT 0,
  avg_latency_ms INT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (service_id, day)
);

CREATE TABLE IF NOT EXISTS public.status_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  impact TEXT NOT NULL CHECK (impact IN ('degraded_performance', 'partial_outage', 'major_outage', 'maintenance')),
  status TEXT NOT NULL DEFAULT 'investigating' CHECK (status IN ('investigating', 'identified', 'monitoring', 'resolved')),
  service_ids TEXT[] NOT NULL DEFAULT '{}',
  description TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('auto', 'manual')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_status_incidents_started ON public.status_incidents(started_at DESC);

CREATE TABLE IF NOT EXISTS public.status_incident_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.status_incidents(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('investigating', 'identified', 'monitoring', 'resolved')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_status_incident_updates_incident ON public.status_incident_updates(incident_id, created_at);

CREATE TABLE IF NOT EXISTS public.status_maintenance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  impact TEXT,
  service_ids TEXT[] NOT NULL DEFAULT '{}',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_status_maintenance_window ON public.status_maintenance(starts_at, ends_at);

-- Adds one monitor cycle to the daily roll-up: one element per service,
-- {"service_id": "...", "status": "...", "latency_ms": 123}.
CREATE OR REPLACE FUNCTION public.status_record_checks(p_day DATE, p_checks JSONB)
RETURNS VOID
LANGUAGE sql
SET search_path = public
AS $$
  INSERT INTO public.status_daily AS d (
    service_id, day, checks_total, checks_operational, checks_degraded,
    checks_partial, checks_major, checks_maintenance, avg_latency_ms, updated_at
  )
  SELECT
    c->>'service_id',
    p_day,
    1,
    (c->>'status' = 'operational')::int,
    (c->>'status' = 'degraded_performance')::int,
    (c->>'status' = 'partial_outage')::int,
    (c->>'status' = 'major_outage')::int,
    (c->>'status' = 'maintenance')::int,
    NULLIF(c->>'latency_ms', '')::int,
    NOW()
  FROM jsonb_array_elements(p_checks) AS c
  ON CONFLICT (service_id, day) DO UPDATE SET
    checks_total = d.checks_total + 1,
    checks_operational = d.checks_operational + EXCLUDED.checks_operational,
    checks_degraded = d.checks_degraded + EXCLUDED.checks_degraded,
    checks_partial = d.checks_partial + EXCLUDED.checks_partial,
    checks_major = d.checks_major + EXCLUDED.checks_major,
    checks_maintenance = d.checks_maintenance + EXCLUDED.checks_maintenance,
    avg_latency_ms = CASE
      WHEN EXCLUDED.avg_latency_ms IS NULL THEN d.avg_latency_ms
      WHEN d.avg_latency_ms IS NULL THEN EXCLUDED.avg_latency_ms
      ELSE ((d.avg_latency_ms::bigint * d.checks_total + EXCLUDED.avg_latency_ms) / (d.checks_total + 1))::int
    END,
    updated_at = NOW();
$$;

DO $$
DECLARE
  status_tables TEXT[] := ARRAY['status_daily', 'status_incidents', 'status_incident_updates', 'status_maintenance'];
  t TEXT;
  p RECORD;
BEGIN
  FOREACH t IN ARRAY status_tables
  LOOP
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, t);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      'service_role_all_' || t, t
    );
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.status_record_checks(DATE, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.status_record_checks(DATE, JSONB) TO service_role;

-- =====================================================================
-- PART 8: FINANCE MODULE (Multi-site, Configurable Approvals & Reconciliation)
-- =====================================================================

-- 1. Organizations table
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.organizations (id, name, slug, status)
VALUES ('00000000-0000-0000-0000-000000000001'::uuid, 'SD Commercial Operations', 'sd-commercial', 'active')
ON CONFLICT (id) DO NOTHING;

-- 2. Finance Vendors
CREATE TABLE IF NOT EXISTS public.finance_vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid REFERENCES public.organizations(id),
  vendor_name TEXT NOT NULL,
  vendor_reference TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  payment_details JSONB DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_vendors_org ON public.finance_vendors(organization_id, status);

-- 3. Finance Bills
CREATE TABLE IF NOT EXISTS public.finance_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid REFERENCES public.organizations(id),
  site_id TEXT NOT NULL REFERENCES public.sites(id) ON DELETE RESTRICT,
  vendor_id UUID REFERENCES public.finance_vendors(id) ON DELETE SET NULL,
  bill_number TEXT NOT NULL,
  bill_type TEXT NOT NULL CHECK (
    bill_type IN ('vendor_invoice', 'credit_card_expense', 'delivery_note', 'other_expense')
  ),
  bill_date DATE NOT NULL,
  due_date DATE,
  currency CHAR(3) NOT NULL DEFAULT 'GBP',
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
  description TEXT,
  purchase_reference TEXT,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN (
      'draft', 'submitted', 'under_review', 'verification_pending', 'query_raised',
      'awaiting_approval', 'approved', 'rejected', 'payment_pending', 'partially_paid',
      'paid', 'reconciliation_pending', 'reconciled', 'cancelled'
    )
  ),
  final_approved_by UUID REFERENCES public.profiles(id),
  final_approved_at TIMESTAMPTZ,
  rejected_by UUID REFERENCES public.profiles(id),
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_bills_org_status ON public.finance_bills(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_finance_bills_site ON public.finance_bills(site_id);
CREATE INDEX IF NOT EXISTS idx_finance_bills_vendor ON public.finance_bills(vendor_id);
CREATE INDEX IF NOT EXISTS idx_finance_bills_submitted_at ON public.finance_bills(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_bills_due_date ON public.finance_bills(due_date);

-- 4. Bill Items
CREATE TABLE IF NOT EXISTS public.finance_bill_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_bill_items_bill ON public.finance_bill_items(bill_id);

-- 5. Bill Attachments
CREATE TABLE IF NOT EXISTS public.finance_bill_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'finance-documents',
  storage_path TEXT NOT NULL,
  attachment_type TEXT NOT NULL CHECK (
    attachment_type IN (
      'vendor_invoice', 'delivery_note', 'credit_card_receipt', 'purchase_order', 'proof_of_delivery', 'other'
    )
  ),
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_bill_attachments_bill ON public.finance_bill_attachments(bill_id);

-- 6. Verification Profiles & Members
CREATE TABLE IF NOT EXISTS public.finance_verification_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid REFERENCES public.organizations(id),
  name TEXT NOT NULL,
  description TEXT,
  profile_type TEXT NOT NULL CHECK (
    profile_type IN (
      'site_verification', 'procurement_verification', 'finance_verification', 'management_verification', 'custom'
    )
  ),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.finance_profile_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.finance_verification_profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, user_id)
);

-- 7. Verification Tasks & Responses
CREATE TABLE IF NOT EXISTS public.finance_verification_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.finance_verification_profiles(id),
  assigned_to UUID NOT NULL REFERENCES auth.users(id),
  assigned_by UUID NOT NULL REFERENCES auth.users(id),
  instructions TEXT,
  due_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (
    status IN ('assigned', 'in_progress', 'submitted', 'returned', 'cancelled')
  ),
  result TEXT CHECK (
    result IS NULL OR result IN ('verified', 'query', 'rejected', 'needs_more_information')
  ),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_tasks_assigned ON public.finance_verification_tasks(assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_finance_tasks_bill ON public.finance_verification_tasks(bill_id);

CREATE TABLE IF NOT EXISTS public.finance_verification_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.finance_verification_tasks(id) ON DELETE CASCADE,
  result TEXT NOT NULL CHECK (
    result IN ('verified', 'query', 'rejected', 'needs_more_information')
  ),
  comments TEXT,
  responded_by UUID NOT NULL REFERENCES auth.users(id),
  responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Routing Rules
CREATE TABLE IF NOT EXISTS public.finance_routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid REFERENCES public.organizations(id),
  name TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  bill_type TEXT,
  min_amount NUMERIC(14,2) CHECK (min_amount IS NULL OR min_amount >= 0),
  max_amount NUMERIC(14,2) CHECK (max_amount IS NULL OR max_amount >= 0),
  verification_profile_id UUID REFERENCES public.finance_verification_profiles(id) ON DELETE SET NULL,
  requires_external_approval BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (min_amount IS NULL OR max_amount IS NULL OR min_amount <= max_amount)
);

-- 9. Approval Requests & Responses
CREATE TABLE IF NOT EXISTS public.finance_approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  routing_rule_id UUID REFERENCES public.finance_routing_rules(id) ON DELETE SET NULL,
  requested_by UUID NOT NULL REFERENCES auth.users(id),
  assigned_to UUID NOT NULL REFERENCES auth.users(id),
  approval_type TEXT NOT NULL CHECK (
    approval_type IN ('department_approval', 'manager_approval', 'finance_final_approval')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'in_progress', 'approved', 'rejected', 'returned', 'cancelled')
  ),
  request_message TEXT,
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_approvals_assigned ON public.finance_approval_requests(assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_finance_approvals_bill ON public.finance_approval_requests(bill_id);

CREATE TABLE IF NOT EXISTS public.finance_approval_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id UUID NOT NULL REFERENCES public.finance_approval_requests(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (
    decision IN ('approved', 'rejected', 'query', 'returned')
  ),
  comments TEXT,
  responded_by UUID NOT NULL REFERENCES auth.users(id),
  responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Bill Queries & Responses
CREATE TABLE IF NOT EXISTS public.finance_bill_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  raised_by UUID NOT NULL REFERENCES auth.users(id),
  assigned_to UUID NOT NULL REFERENCES auth.users(id),
  query_type TEXT NOT NULL CHECK (
    query_type IN ('missing_document', 'amount_discrepancy', 'delivery_confirmation', 'vendor_clarification', 'other')
  ),
  question TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (
    priority IN ('low', 'normal', 'high', 'urgent')
  ),
  status TEXT NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'in_progress', 'responded', 'resolved', 'closed')
  ),
  due_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_queries_assigned ON public.finance_bill_queries(assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_finance_queries_bill ON public.finance_bill_queries(bill_id);

CREATE TABLE IF NOT EXISTS public.finance_query_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id UUID NOT NULL REFERENCES public.finance_bill_queries(id) ON DELETE CASCADE,
  response_text TEXT NOT NULL,
  responded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Manual Reconciliation Records
CREATE TABLE IF NOT EXISTS public.finance_reconciliation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  reconciliation_type TEXT NOT NULL CHECK (
    reconciliation_type IN ('invoice_delivery_note', 'invoice_purchase_reference', 'invoice_payment', 'other')
  ),
  reference_number TEXT,
  expected_amount NUMERIC(14,2),
  actual_amount NUMERIC(14,2),
  variance_amount NUMERIC(14,2),
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (
    status IN ('not_started', 'in_progress', 'matched', 'partial_match', 'discrepancy', 'resolved')
  ),
  notes TEXT,
  matched_by UUID REFERENCES auth.users(id),
  reconciled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_reconciliation_bill ON public.finance_reconciliation_records(bill_id);
CREATE INDEX IF NOT EXISTS idx_finance_reconciliation_status ON public.finance_reconciliation_records(status);

-- 12. Payment Records
CREATE TABLE IF NOT EXISTS public.finance_payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  payment_reference TEXT,
  payment_amount NUMERIC(14,2) NOT NULL CHECK (payment_amount > 0),
  payment_date DATE,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('pending', 'processing', 'paid', 'failed', 'cancelled')
  ),
  recorded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_payment_records_bill ON public.finance_payment_records(bill_id);

-- 13. Audit Trails & Status History
CREATE TABLE IF NOT EXISTS public.finance_bill_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID NOT NULL REFERENCES auth.users(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_bill_history_bill ON public.finance_bill_status_history(bill_id);

CREATE TABLE IF NOT EXISTS public.finance_workflow_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_user_id UUID NOT NULL REFERENCES auth.users(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_workflow_events_bill ON public.finance_workflow_events(bill_id);

-- Apply updated_at trigger across finance tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'organizations', 'finance_vendors', 'finance_bills', 'finance_verification_profiles',
    'finance_verification_tasks', 'finance_routing_rules', 'finance_approval_requests',
    'finance_bill_queries', 'finance_reconciliation_records', 'finance_payment_records'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', tbl, tbl);
  END LOOP;
END $$;

-- Helpers and RLS
CREATE OR REPLACE FUNCTION public.is_finance_user(p_user_id UUID, p_org_id UUID DEFAULT NULL)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
  RETURN v_role IN ('Super Admin', 'Admin');
END;
$$;

CREATE OR REPLACE FUNCTION public.can_access_finance_site(p_user_id UUID, p_site_id TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
DECLARE
  v_role TEXT;
  v_assigned TEXT;
BEGIN
  SELECT role, assigned_site INTO v_role, v_assigned FROM public.profiles WHERE id = p_user_id;
  IF v_role IN ('Super Admin', 'Admin', 'Regional Manager') THEN
    RETURN TRUE;
  END IF;
  IF v_assigned = 'All Sites' OR v_assigned = p_site_id THEN
    RETURN TRUE;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.property_user_assignments 
    WHERE user_id = p_user_id AND (property_id = p_site_id OR p_site_id = ANY(assigned_properties))
  );
END;
$$;

-- Enable RLS across all finance tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bill_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bill_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_verification_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_profile_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_verification_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_verification_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_approval_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bill_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_query_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_reconciliation_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bill_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_workflow_events ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
  finance_tables TEXT[] := ARRAY[
    'organizations', 'finance_vendors', 'finance_bills', 'finance_bill_items',
    'finance_bill_attachments', 'finance_verification_profiles', 'finance_profile_members',
    'finance_verification_tasks', 'finance_verification_responses', 'finance_routing_rules',
    'finance_approval_requests', 'finance_approval_responses', 'finance_bill_queries',
    'finance_query_responses', 'finance_reconciliation_records', 'finance_payment_records',
    'finance_bill_status_history', 'finance_workflow_events'
  ];
BEGIN
  FOREACH t IN ARRAY finance_tables LOOP
    EXECUTE format('GRANT ALL ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "finance_bills_select_policy" ON public.finance_bills;
CREATE POLICY "finance_bills_select_policy" ON public.finance_bills
FOR SELECT TO authenticated
USING (
  public.is_finance_user(auth.uid(), organization_id)
  OR public.can_access_finance_site(auth.uid(), site_id)
  OR submitted_by = auth.uid()
);

DROP POLICY IF EXISTS "finance_bills_insert_policy" ON public.finance_bills;
CREATE POLICY "finance_bills_insert_policy" ON public.finance_bills
FOR INSERT TO authenticated
WITH CHECK (
  submitted_by = auth.uid()
  AND public.can_access_finance_site(auth.uid(), site_id)
);

DROP POLICY IF EXISTS "finance_bills_update_policy" ON public.finance_bills;
CREATE POLICY "finance_bills_update_policy" ON public.finance_bills
FOR UPDATE TO authenticated
USING (
  public.is_finance_user(auth.uid(), organization_id)
  OR (submitted_by = auth.uid() AND status IN ('draft', 'query_raised'))
);

DO $$
DECLARE
  child_tbl TEXT;
  child_tables TEXT[] := ARRAY[
    'finance_bill_items', 'finance_bill_attachments', 'finance_verification_tasks',
    'finance_approval_requests', 'finance_bill_queries', 'finance_reconciliation_records',
    'finance_payment_records', 'finance_bill_status_history', 'finance_workflow_events'
  ];
BEGIN
  FOREACH child_tbl IN ARRAY child_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', child_tbl || '_select_policy', child_tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (
        EXISTS (
          SELECT 1 FROM public.finance_bills b 
          WHERE b.id = %I.bill_id AND (
            public.is_finance_user(auth.uid(), b.organization_id)
            OR public.can_access_finance_site(auth.uid(), b.site_id)
            OR b.submitted_by = auth.uid()
          )
        )
      )', child_tbl || '_select_policy', child_tbl, child_tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', child_tbl || '_all_policy', child_tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
      child_tbl || '_all_policy', child_tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS "organizations_select_policy" ON public.organizations;
CREATE POLICY "organizations_select_policy" ON public.organizations FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "finance_vendors_select_policy" ON public.finance_vendors;
CREATE POLICY "finance_vendors_select_policy" ON public.finance_vendors FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "finance_vendors_manage_policy" ON public.finance_vendors;
CREATE POLICY "finance_vendors_manage_policy" ON public.finance_vendors FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Workflow RPC State Machine Functions
CREATE OR REPLACE FUNCTION public.fn_finance_submit_bill(p_bill_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_bill RECORD;
BEGIN
  SELECT * INTO v_bill FROM public.finance_bills WHERE id = p_bill_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bill not found');
  END IF;
  IF v_bill.status NOT IN ('draft', 'query_raised') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bill is not in a submittable state');
  END IF;

  UPDATE public.finance_bills
  SET status = 'submitted', updated_at = NOW()
  WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_status_history (bill_id, old_status, new_status, changed_by, reason)
  VALUES (p_bill_id, v_bill.status, 'submitted', auth.uid(), 'Bill submitted for review');

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'bill_submitted', auth.uid(), jsonb_build_object('total_amount', v_bill.total_amount));

  RETURN jsonb_build_object('success', true, 'status', 'submitted');
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_final_approval(p_bill_id UUID, p_comments TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_bill RECORD;
  v_user_role TEXT;
BEGIN
  SELECT * INTO v_bill FROM public.finance_bills WHERE id = p_bill_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bill not found');
  END IF;

  SELECT role INTO v_user_role FROM public.profiles WHERE id = auth.uid();
  IF v_user_role IS NULL OR v_user_role NOT IN ('Super Admin', 'Admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Only Finance can grant final approval');
  END IF;

  IF v_bill.submitted_by = auth.uid() AND v_user_role NOT IN ('Super Admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Segregation of duties: Submitter cannot grant final approval');
  END IF;

  UPDATE public.finance_bills
  SET status = 'approved',
      final_approved_by = auth.uid(),
      final_approved_at = NOW(),
      updated_at = NOW()
  WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_status_history (bill_id, old_status, new_status, changed_by, reason)
  VALUES (p_bill_id, v_bill.status, 'approved', auth.uid(), COALESCE(p_comments, 'Final Finance Approval granted'));

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'approval_decided', auth.uid(), jsonb_build_object('decision', 'approved', 'comments', p_comments));

  RETURN jsonb_build_object('success', true, 'status', 'approved');
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_reject_bill(p_bill_id UUID, p_reason TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_bill RECORD;
BEGIN
  SELECT * INTO v_bill FROM public.finance_bills WHERE id = p_bill_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bill not found');
  END IF;

  UPDATE public.finance_bills
  SET status = 'rejected',
      rejected_by = auth.uid(),
      rejected_at = NOW(),
      rejection_reason = p_reason,
      updated_at = NOW()
  WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_status_history (bill_id, old_status, new_status, changed_by, reason)
  VALUES (p_bill_id, v_bill.status, 'rejected', auth.uid(), p_reason);

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'approval_decided', auth.uid(), jsonb_build_object('decision', 'rejected', 'reason', p_reason));

  RETURN jsonb_build_object('success', true, 'status', 'rejected');
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_raise_query(
  p_bill_id UUID,
  p_query_type TEXT,
  p_question TEXT,
  p_assigned_to UUID,
  p_priority TEXT DEFAULT 'normal'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_query_id UUID;
  v_old_status TEXT;
BEGIN
  SELECT status INTO v_old_status FROM public.finance_bills WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_queries (bill_id, raised_by, assigned_to, query_type, question, priority, status)
  VALUES (p_bill_id, auth.uid(), p_assigned_to, p_query_type, p_question, p_priority, 'open')
  RETURNING id INTO v_query_id;

  UPDATE public.finance_bills
  SET status = 'query_raised', updated_at = NOW()
  WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_status_history (bill_id, old_status, new_status, changed_by, reason)
  VALUES (p_bill_id, v_old_status, 'query_raised', auth.uid(), 'Query raised: ' || p_question);

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'query_raised', auth.uid(), jsonb_build_object('query_id', v_query_id, 'type', p_query_type));

  RETURN jsonb_build_object('success', true, 'query_id', v_query_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_respond_query(
  p_query_id UUID,
  p_response_text TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_bill_id UUID;
BEGIN
  SELECT bill_id INTO v_bill_id FROM public.finance_bill_queries WHERE id = p_query_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Query not found');
  END IF;

  INSERT INTO public.finance_query_responses (query_id, response_text, responded_by)
  VALUES (p_query_id, p_response_text, auth.uid());

  UPDATE public.finance_bill_queries
  SET status = 'responded', updated_at = NOW()
  WHERE id = p_query_id;

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (v_bill_id, 'query_responded', auth.uid(), jsonb_build_object('query_id', p_query_id));

  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_record_reconciliation(
  p_bill_id UUID,
  p_reconciliation_type TEXT,
  p_reference_number TEXT,
  p_expected_amount NUMERIC,
  p_actual_amount NUMERIC,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_rec_id UUID;
  v_variance NUMERIC;
  v_rec_status TEXT;
BEGIN
  v_variance := COALESCE(p_actual_amount, 0) - COALESCE(p_expected_amount, 0);
  IF v_variance = 0 THEN
    v_rec_status := 'matched';
  ELSE
    v_rec_status := 'discrepancy';
  END IF;

  INSERT INTO public.finance_reconciliation_records (
    bill_id, reconciliation_type, reference_number, expected_amount, actual_amount,
    variance_amount, status, notes, matched_by, reconciled_at
  )
  VALUES (
    p_bill_id, p_reconciliation_type, p_reference_number, p_expected_amount, p_actual_amount,
    v_variance, v_rec_status, p_notes, auth.uid(), NOW()
  )
  RETURNING id INTO v_rec_id;

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'reconciliation_completed', auth.uid(), jsonb_build_object('reconciliation_id', v_rec_id, 'status', v_rec_status, 'variance', v_variance));

  RETURN jsonb_build_object('success', true, 'reconciliation_id', v_rec_id, 'status', v_rec_status, 'variance', v_variance);
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_finance_record_payment(
  p_bill_id UUID,
  p_payment_reference TEXT,
  p_payment_amount NUMERIC,
  p_payment_date DATE DEFAULT CURRENT_DATE,
  p_payment_status TEXT DEFAULT 'paid'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_bill RECORD;
  v_paid_total NUMERIC;
  v_new_bill_status TEXT;
BEGIN
  SELECT * INTO v_bill FROM public.finance_bills WHERE id = p_bill_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bill not found');
  END IF;

  INSERT INTO public.finance_payment_records (
    bill_id, payment_reference, payment_amount, payment_date, payment_status, recorded_by
  )
  VALUES (
    p_bill_id, p_payment_reference, p_payment_amount, p_payment_date, p_payment_status, auth.uid()
  );

  SELECT COALESCE(SUM(payment_amount), 0) INTO v_paid_total
  FROM public.finance_payment_records
  WHERE bill_id = p_bill_id AND payment_status = 'paid';

  IF v_paid_total >= v_bill.total_amount THEN
    v_new_bill_status := 'paid';
  ELSIF v_paid_total > 0 THEN
    v_new_bill_status := 'partially_paid';
  ELSE
    v_new_bill_status := 'payment_pending';
  END IF;

  UPDATE public.finance_bills
  SET status = v_new_bill_status, updated_at = NOW()
  WHERE id = p_bill_id;

  INSERT INTO public.finance_bill_status_history (bill_id, old_status, new_status, changed_by, reason)
  VALUES (p_bill_id, v_bill.status, v_new_bill_status, auth.uid(), 'Payment recorded: ' || p_payment_reference || ' (' || p_payment_amount || ')');

  INSERT INTO public.finance_workflow_events (bill_id, event_type, actor_user_id, metadata)
  VALUES (p_bill_id, 'payment_recorded', auth.uid(), jsonb_build_object('amount', p_payment_amount, 'reference', p_payment_reference));

  RETURN jsonb_build_object('success', true, 'bill_status', v_new_bill_status, 'total_paid', v_paid_total);
END;
$$;

-- =====================================================================
-- PART 9: SCHEMA VERSION MARKER
-- =====================================================================
INSERT INTO public.app_settings (id, value, updated_by)
VALUES ('schema_version', '{"version": "2026-09-20.1-finance"}'::jsonb, 'migration')
ON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW();

-- Ask PostgREST to pick up new tables and columns immediately.

-- ============================================================================
-- Default Finance Vendors
-- Brakes, Total Commercial Laundry, British Gas and Enterprise are real suppliers the business uses.
-- ON CONFLICT DO NOTHING: a re-run never overwrites details someone has since edited, and puts back a row that was removed.
-- (Apex Facilities and Direct Site Supplies were demo-only and are no longer seeded; see migration 038.)
-- ============================================================================
INSERT INTO public.finance_vendors (id, organization_id, vendor_name, vendor_reference, contact_email, contact_phone, status)
VALUES
  ('00000000-0000-0000-0001-000000000002'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'Brakes Foodservice Wholesale', 'BRAKES-UK-88', 'orders@brake.co.uk', '+44 34 5606 9090', 'active'),
  ('00000000-0000-0000-0001-000000000003'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'Total Commercial Laundry Solutions', 'TOT-LAU-09', 'billing@totallaundry.co.uk', '+44 16 1496 0233', 'active'),
  ('00000000-0000-0000-0001-000000000004'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'British Gas Business Energy', 'BG-UTIL-44', 'business@britishgas.co.uk', '+44 33 0100 0050', 'active'),
  ('00000000-0000-0000-0001-000000000005'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'Enterprise Rent-A-Car Commercial', 'ENT-FLEET-12', 'commercial@enterprise.co.uk', '+44 80 0800 2277', 'active')
ON CONFLICT (id) DO NOTHING;

-- =====================================================================
-- PART 10: DOCUMENT BUILDER MODULE (Single Unified Table: doc_builder)
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.doc_builder (
  id TEXT PRIMARY KEY,
  record_type TEXT NOT NULL DEFAULT 'document', -- 'template' | 'document' | 'audit'
  template_id TEXT,
  site TEXT NOT NULL DEFAULT 'All Sites',
  title TEXT NOT NULL,
  document_number TEXT,
  category TEXT DEFAULT 'General',
  status TEXT DEFAULT 'draft',
  field_values JSONB DEFAULT '{}',
  created_by TEXT,
  created_by_name TEXT,
  created_by_role TEXT,
  created_by_email TEXT,
  updated_by TEXT,
  updated_by_name TEXT,
  updated_by_role TEXT,
  finalized_at TIMESTAMPTZ,
  finalized_by TEXT,
  data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_doc_builder_updated_at'
  ) THEN
    CREATE TRIGGER update_doc_builder_updated_at
      BEFORE UPDATE ON public.doc_builder
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- =====================================================================
-- PART 11: HO REPORT GENERATOR MODULE (Dedicated Separate Tables)
-- =====================================================================

-- 1. HO Report Templates Table
CREATE TABLE IF NOT EXISTS public.ho_report_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'Operations',
  is_active BOOLEAN DEFAULT true,
  current_version INTEGER DEFAULT 1,
  field_definitions JSONB DEFAULT '[]'::jsonb,
  layout_config JSONB DEFAULT '{}'::jsonb,
  header_config JSONB DEFAULT '{}'::jsonb,
  footer_config JSONB DEFAULT '{}'::jsonb,
  created_by TEXT,
  data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_ho_report_templates_updated_at'
  ) THEN
    CREATE TRIGGER update_ho_report_templates_updated_at
      BEFORE UPDATE ON public.ho_report_templates
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ho_report_templates_active ON public.ho_report_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_ho_report_templates_category ON public.ho_report_templates(category);

-- 2. HO Report Records Table (Generated documents prepared in DOCX/PDF)
CREATE TABLE IF NOT EXISTS public.ho_report_records (
  id TEXT PRIMARY KEY,
  template_id TEXT REFERENCES public.ho_report_templates(id) ON DELETE SET NULL,
  site TEXT NOT NULL DEFAULT 'All Sites',
  title TEXT NOT NULL,
  document_number TEXT,
  category TEXT DEFAULT 'General',
  status TEXT DEFAULT 'draft',                 -- 'draft' | 'final'
  prepared_format TEXT,                        -- 'docx' | 'pdf' | 'both'
  docx_url TEXT,
  pdf_url TEXT,
  field_values JSONB DEFAULT '{}'::jsonb,
  field_definitions JSONB DEFAULT '[]'::jsonb,
  layout_config JSONB DEFAULT '{}'::jsonb,
  header_config JSONB DEFAULT '{}'::jsonb,
  footer_config JSONB DEFAULT '{}'::jsonb,
  created_by TEXT,
  created_by_name TEXT,
  created_by_role TEXT,
  created_by_email TEXT,
  updated_by TEXT,
  updated_by_name TEXT,
  updated_by_role TEXT,
  finalized_at TIMESTAMPTZ,
  finalized_by TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_ho_report_records_updated_at'
  ) THEN
    CREATE TRIGGER update_ho_report_records_updated_at
      BEFORE UPDATE ON public.ho_report_records
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ho_report_records_site ON public.ho_report_records(site);
CREATE INDEX IF NOT EXISTS idx_ho_report_records_status ON public.ho_report_records(status);
CREATE INDEX IF NOT EXISTS idx_ho_report_records_template ON public.ho_report_records(template_id);
CREATE INDEX IF NOT EXISTS idx_ho_report_records_prepared ON public.ho_report_records(prepared_format);
CREATE INDEX IF NOT EXISTS idx_ho_report_records_updated_at ON public.ho_report_records(updated_at DESC);

-- 3. HO Report Audit Logs Table
CREATE TABLE IF NOT EXISTS public.ho_report_audit_logs (
  id TEXT PRIMARY KEY,
  record_id TEXT,
  template_id TEXT,
  action TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  user_role TEXT,
  user_email TEXT,
  site TEXT,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ho_report_audit_record ON public.ho_report_audit_logs(record_id);
-- =====================================================================
-- SUPABASE REALTIME REPLICATION CONFIGURATION
-- =====================================================================

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'ir_records',
    'maintenance_records',
    'data_change_requests',
    'escalations',
    'referrals',
    'vulnerable_residents',
    'challenging_behavior',
    'laundry_logs',
    'hot_food_logs',
    'public_transport_records',
    'compliance_records',
    'gp_appointments',
    'rfa_welfare_checks',
    'dispersal_records',
    'booklet_collections',
    'vcs_agencies',
    'food_wastage_records',
    'daily_register_rooms',
    'daily_register_records',
    'new_arrivals_records',
    'eviction_records',
    'sites',
    'finance_bills',
    'documents',
    'ho_report_records',
    'audit_trails',
    'email_notification_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', tbl);
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'ir_records',
    'maintenance_records',
    'data_change_requests',
    'escalations',
    'referrals',
    'vulnerable_residents',
    'challenging_behavior',
    'laundry_logs',
    'hot_food_logs',
    'public_transport_records',
    'compliance_records',
    'gp_appointments',
    'rfa_welfare_checks',
    'dispersal_records',
    'booklet_collections',
    'vcs_agencies',
    'food_wastage_records',
    'daily_register_rooms',
    'daily_register_records',
    'new_arrivals_records',
    'eviction_records',
    'sites',
    'finance_bills',
    'documents',
    'ho_report_records',
    'audit_trails',
    'email_notification_logs',
    'welfare_checks',
    'food_surveys',
    'food_meal_ratings',
    'room_checks',
    'room_check_items'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY tables LOOP
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
        IF NOT EXISTS (
          SELECT 1 FROM pg_publication_tables 
          WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
        ) THEN
          EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
        END IF;
      END IF;
    END LOOP;
  END IF;
END $$;

-- =====================================================================
-- PART 12: WELFARE CHECKS, FOOD SURVEY CHECKS & ROOM CHECKS
-- =====================================================================

-- Welfare Checks
CREATE TABLE IF NOT EXISTS public.welfare_checks (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  site_name TEXT NOT NULL,
  service_user_id TEXT,
  port_reference TEXT NOT NULL,
  flat_number TEXT,
  officer_id TEXT,
  officer_name TEXT,
  check_datetime TIMESTAMPTZ DEFAULT NOW(),
  safeguarding_statement_agreement BOOLEAN DEFAULT false,
  valid_port_reference BOOLEAN DEFAULT true,
  location_type TEXT,
  location_other TEXT,
  contact_method TEXT,
  contact_method_other TEXT,
  wants_welfare_engagement BOOLEAN DEFAULT true,
  family_or_individual TEXT DEFAULT 'Individual',
  gp_registered BOOLEAN DEFAULT false,
  gp_details TEXT,
  physical_health_change BOOLEAN DEFAULT false,
  physical_health_details TEXT,
  coronavirus_awareness BOOLEAN DEFAULT false,
  coronavirus_symptoms_awareness BOOLEAN DEFAULT false,
  previous_coronavirus BOOLEAN DEFAULT false,
  knows_symptom_action BOOLEAN DEFAULT false,
  knows_worsening_contact BOOLEAN DEFAULT false,
  knows_assistance_contact BOOLEAN DEFAULT false,
  mental_health_change BOOLEAN DEFAULT false,
  mental_health_details TEXT,
  other_welfare_issues TEXT,
  maintenance_issues TEXT,
  safeguarding_concerns TEXT,
  window_restrictors_intact BOOLEAN DEFAULT true,
  smoke_alarms_working BOOLEAN DEFAULT true,
  status TEXT DEFAULT 'Completed',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_welfare_checks_site ON public.welfare_checks(site_name);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_site_id ON public.welfare_checks(site_id);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_port_ref ON public.welfare_checks(port_reference);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_datetime ON public.welfare_checks(check_datetime DESC);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_created_at ON public.welfare_checks(created_at DESC);

DROP TRIGGER IF EXISTS trg_welfare_checks_updated_at ON public.welfare_checks;
CREATE TRIGGER trg_welfare_checks_updated_at
  BEFORE UPDATE ON public.welfare_checks
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.welfare_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.welfare_checks FROM anon;
GRANT ALL ON public.welfare_checks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.welfare_checks TO authenticated;

DROP POLICY IF EXISTS p_welfare_checks_auth_all ON public.welfare_checks;
CREATE POLICY p_welfare_checks_auth_all ON public.welfare_checks
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Food Surveys
CREATE TABLE IF NOT EXISTS public.food_surveys (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  site_name TEXT NOT NULL,
  port_reference TEXT NOT NULL,
  house_officer_name TEXT,
  overall_food_quality TEXT,
  server_quality TEXT,
  dining_area_cleanliness TEXT,
  overall_food_rating TEXT,
  menu_diversity TEXT,
  favourite_dish TEXT,
  least_favourite_dish TEXT,
  suggested_dishes TEXT,
  food_allergies TEXT,
  portion_sizes TEXT,
  known_allergies TEXT,
  dietary_requirements TEXT,
  takeaway_awareness BOOLEAN DEFAULT false,
  snack_awareness BOOLEAN DEFAULT false,
  other_feedback TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_food_surveys_site ON public.food_surveys(site_name);
CREATE INDEX IF NOT EXISTS idx_food_surveys_site_id ON public.food_surveys(site_id);
CREATE INDEX IF NOT EXISTS idx_food_surveys_port_ref ON public.food_surveys(port_reference);
CREATE INDEX IF NOT EXISTS idx_food_surveys_created_at ON public.food_surveys(created_at DESC);

DROP TRIGGER IF EXISTS trg_food_surveys_updated_at ON public.food_surveys;
CREATE TRIGGER trg_food_surveys_updated_at
  BEFORE UPDATE ON public.food_surveys
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.food_surveys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.food_surveys FROM anon;
GRANT ALL ON public.food_surveys TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_surveys TO authenticated;

DROP POLICY IF EXISTS p_food_surveys_auth_all ON public.food_surveys;
CREATE POLICY p_food_surveys_auth_all ON public.food_surveys
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Food Meal Ratings
CREATE TABLE IF NOT EXISTS public.food_meal_ratings (
  id TEXT PRIMARY KEY,
  food_survey_id TEXT NOT NULL REFERENCES public.food_surveys(id) ON DELETE CASCADE,
  day_of_week TEXT NOT NULL,
  meal_type TEXT NOT NULL,
  rating TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_food_meal_ratings_survey ON public.food_meal_ratings(food_survey_id);
CREATE INDEX IF NOT EXISTS idx_food_meal_ratings_day_meal ON public.food_meal_ratings(day_of_week, meal_type);

ALTER TABLE public.food_meal_ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.food_meal_ratings FROM anon;
GRANT ALL ON public.food_meal_ratings TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_meal_ratings TO authenticated;

DROP POLICY IF EXISTS p_food_meal_ratings_auth_all ON public.food_meal_ratings;
CREATE POLICY p_food_meal_ratings_auth_all ON public.food_meal_ratings
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Room Checks
CREATE TABLE IF NOT EXISTS public.room_checks (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  site_name TEXT NOT NULL,
  room_number TEXT NOT NULL,
  aic_reference TEXT,
  officer_id TEXT,
  officer_name TEXT,
  inspection_date TEXT NOT NULL,
  overall_status TEXT NOT NULL DEFAULT 'Passed',
  final_comments TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_checks_site ON public.room_checks(site_name);
CREATE INDEX IF NOT EXISTS idx_room_checks_site_id ON public.room_checks(site_id);
CREATE INDEX IF NOT EXISTS idx_room_checks_room ON public.room_checks(room_number);
CREATE INDEX IF NOT EXISTS idx_room_checks_status ON public.room_checks(overall_status);
CREATE INDEX IF NOT EXISTS idx_room_checks_inspection_date ON public.room_checks(inspection_date DESC);
CREATE INDEX IF NOT EXISTS idx_room_checks_created_at ON public.room_checks(created_at DESC);

DROP TRIGGER IF EXISTS trg_room_checks_updated_at ON public.room_checks;
CREATE TRIGGER trg_room_checks_updated_at
  BEFORE UPDATE ON public.room_checks
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.room_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_checks FROM anon;
GRANT ALL ON public.room_checks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_checks TO authenticated;

DROP POLICY IF EXISTS p_room_checks_auth_all ON public.room_checks;
CREATE POLICY p_room_checks_auth_all ON public.room_checks
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Room Check Items
CREATE TABLE IF NOT EXISTS public.room_check_items (
  id TEXT PRIMARY KEY,
  room_check_id TEXT NOT NULL REFERENCES public.room_checks(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  question_key TEXT NOT NULL,
  question_text TEXT NOT NULL,
  response TEXT NOT NULL,
  comment TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_check_items_check ON public.room_check_items(room_check_id);
CREATE INDEX IF NOT EXISTS idx_room_check_items_key ON public.room_check_items(question_key);
CREATE INDEX IF NOT EXISTS idx_room_check_items_sort ON public.room_check_items(sort_order);

ALTER TABLE public.room_check_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_check_items FROM anon;
GRANT ALL ON public.room_check_items TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_check_items TO authenticated;

DROP POLICY IF EXISTS p_room_check_items_auth_all ON public.room_check_items;
CREATE POLICY p_room_check_items_auth_all ON public.room_check_items
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =====================================================================
-- PART 6: CENTRALISED SERVICE USER & PROPERTY MANAGEMENT MASTER TABLES
-- =====================================================================

-- Extend existing public.sites table with master fields
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS site_code TEXT;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS site_name TEXT;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS address_line_1 TEXT;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS address_line_2 TEXT;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS county TEXT;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS postcode TEXT;

-- Backfill site_name from name where null
UPDATE public.sites SET site_name = name WHERE site_name IS NULL AND name IS NOT NULL;

-- 1. Properties
CREATE TABLE IF NOT EXISTS public.properties (
  id TEXT PRIMARY KEY,
  property_reference TEXT UNIQUE,
  property_name TEXT NOT NULL,
  property_type TEXT DEFAULT 'HMO',
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  address_line_1 TEXT,
  address_line_2 TEXT,
  city TEXT,
  county TEXT,
  postcode TEXT,
  ownership_type TEXT DEFAULT 'Leased',
  provider TEXT,
  landlord TEXT,
  property_manager TEXT,
  maximum_occupancy INTEGER DEFAULT 0,
  bedrooms INTEGER DEFAULT 0,
  bathrooms INTEGER DEFAULT 0,
  number_of_floors INTEGER DEFAULT 1,
  accessibility_information TEXT,
  status TEXT DEFAULT 'Active',
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_properties_site_id ON public.properties(site_id);
CREATE INDEX IF NOT EXISTS idx_properties_status ON public.properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_ref ON public.properties(property_reference);

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.properties FROM anon;
GRANT ALL ON public.properties TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;

DROP POLICY IF EXISTS p_properties_auth_all ON public.properties;
CREATE POLICY p_properties_auth_all ON public.properties
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 2. Property Rooms
CREATE TABLE IF NOT EXISTS public.property_rooms (
  id TEXT PRIMARY KEY,
  room_reference TEXT UNIQUE,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  room_name TEXT,
  room_type TEXT DEFAULT 'Bedroom',
  floor TEXT DEFAULT 'Ground',
  capacity INTEGER DEFAULT 1,
  size TEXT,
  status TEXT DEFAULT 'Available',
  occupancy_status TEXT DEFAULT 'Available',
  description TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_rooms_prop_id ON public.property_rooms(property_id);
CREATE INDEX IF NOT EXISTS idx_property_rooms_status ON public.property_rooms(status);
CREATE INDEX IF NOT EXISTS idx_property_rooms_occupancy ON public.property_rooms(occupancy_status);
CREATE INDEX IF NOT EXISTS idx_property_rooms_ref ON public.property_rooms(room_reference);

DROP TRIGGER IF EXISTS trg_property_rooms_updated_at ON public.property_rooms;
CREATE TRIGGER trg_property_rooms_updated_at
  BEFORE UPDATE ON public.property_rooms
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_rooms FROM anon;
GRANT ALL ON public.property_rooms TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_rooms TO authenticated;

DROP POLICY IF EXISTS p_property_rooms_auth_all ON public.property_rooms;
CREATE POLICY p_property_rooms_auth_all ON public.property_rooms
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 3. Property Facilities
CREATE TABLE IF NOT EXISTS public.property_facilities (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  facility_name TEXT NOT NULL,
  facility_type TEXT,
  is_available BOOLEAN DEFAULT true,
  details TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_facilities_prop_id ON public.property_facilities(property_id);

DROP TRIGGER IF EXISTS trg_property_facilities_updated_at ON public.property_facilities;
CREATE TRIGGER trg_property_facilities_updated_at
  BEFORE UPDATE ON public.property_facilities
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_facilities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_facilities FROM anon;
GRANT ALL ON public.property_facilities TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_facilities TO authenticated;

DROP POLICY IF EXISTS p_property_facilities_auth_all ON public.property_facilities;
CREATE POLICY p_property_facilities_auth_all ON public.property_facilities
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 4. Property Assets
CREATE TABLE IF NOT EXISTS public.property_assets (
  id TEXT PRIMARY KEY,
  asset_reference TEXT UNIQUE,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  serial_number TEXT,
  quantity INTEGER DEFAULT 1,
  condition TEXT DEFAULT 'Good',
  purchase_date DATE,
  warranty_expiry DATE,
  status TEXT DEFAULT 'Active',
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_assets_prop_id ON public.property_assets(property_id);
CREATE INDEX IF NOT EXISTS idx_property_assets_room_id ON public.property_assets(room_id);
CREATE INDEX IF NOT EXISTS idx_property_assets_category ON public.property_assets(category);

DROP TRIGGER IF EXISTS trg_property_assets_updated_at ON public.property_assets;
CREATE TRIGGER trg_property_assets_updated_at
  BEFORE UPDATE ON public.property_assets
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_assets FROM anon;
GRANT ALL ON public.property_assets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_assets TO authenticated;

DROP POLICY IF EXISTS p_property_assets_auth_all ON public.property_assets;
CREATE POLICY p_property_assets_auth_all ON public.property_assets
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Property Compliance
CREATE TABLE IF NOT EXISTS public.property_compliance (
  id TEXT PRIMARY KEY,
  compliance_reference TEXT,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  certificate_number TEXT,
  inspection_date DATE,
  expiry_date DATE,
  provider TEXT,
  status TEXT DEFAULT 'Valid',
  document_id TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_compliance_prop_id ON public.property_compliance(property_id);
CREATE INDEX IF NOT EXISTS idx_property_compliance_expiry ON public.property_compliance(expiry_date);
CREATE INDEX IF NOT EXISTS idx_property_compliance_status ON public.property_compliance(status);

DROP TRIGGER IF EXISTS trg_property_compliance_updated_at ON public.property_compliance;
CREATE TRIGGER trg_property_compliance_updated_at
  BEFORE UPDATE ON public.property_compliance
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_compliance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_compliance FROM anon;
GRANT ALL ON public.property_compliance TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_compliance TO authenticated;

DROP POLICY IF EXISTS p_property_compliance_auth_all ON public.property_compliance;
CREATE POLICY p_property_compliance_auth_all ON public.property_compliance
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 6. Property Documents
CREATE TABLE IF NOT EXISTS public.property_documents (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_name TEXT NOT NULL,
  reference_number TEXT,
  file_url TEXT,
  issue_date DATE,
  expiry_date DATE,
  verification_status TEXT DEFAULT 'Pending',
  uploaded_by TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_documents_prop_id ON public.property_documents(property_id);

DROP TRIGGER IF EXISTS trg_property_documents_updated_at ON public.property_documents;
CREATE TRIGGER trg_property_documents_updated_at
  BEFORE UPDATE ON public.property_documents
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_documents FROM anon;
GRANT ALL ON public.property_documents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_documents TO authenticated;

DROP POLICY IF EXISTS p_property_documents_auth_all ON public.property_documents;
CREATE POLICY p_property_documents_auth_all ON public.property_documents
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 7. Property Contacts
CREATE TABLE IF NOT EXISTS public.property_contacts (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  organisation TEXT,
  role TEXT,
  phone TEXT,
  email TEXT,
  contact_type TEXT DEFAULT 'Landlord',
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_contacts_prop_id ON public.property_contacts(property_id);

DROP TRIGGER IF EXISTS trg_property_contacts_updated_at ON public.property_contacts;
CREATE TRIGGER trg_property_contacts_updated_at
  BEFORE UPDATE ON public.property_contacts
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.property_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_contacts FROM anon;
GRANT ALL ON public.property_contacts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_contacts TO authenticated;

DROP POLICY IF EXISTS p_property_contacts_auth_all ON public.property_contacts;
CREATE POLICY p_property_contacts_auth_all ON public.property_contacts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 8. Service Users
CREATE TABLE IF NOT EXISTS public.service_users (
  id TEXT PRIMARY KEY,
  su_reference TEXT UNIQUE,
  first_name TEXT NOT NULL,
  middle_name TEXT,
  last_name TEXT NOT NULL,
  preferred_name TEXT,
  date_of_birth DATE,
  gender TEXT,
  nationality TEXT,
  preferred_language TEXT,
  interpreter_required BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'Active',
  external_reference TEXT,
  case_reference TEXT,
  referral_date DATE,
  arrival_date DATE,
  site_id TEXT REFERENCES public.sites(id) ON DELETE SET NULL,
  disability_category TEXT DEFAULT 'None',
  disability_type TEXT,
  vulnerable TEXT NOT NULL DEFAULT 'No' CHECK (vulnerable IN ('Yes', 'No')),
  personal_evacuation_plan TEXT NOT NULL DEFAULT 'GEEP – General Emergency Evacuation Plan' CHECK (personal_evacuation_plan IN ('PEEP – Personal Emergency Evacuation Plan', 'GEEP – General Emergency Evacuation Plan')),
  gp_registration TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_users_status ON public.service_users(status);
CREATE INDEX IF NOT EXISTS idx_service_users_site_id ON public.service_users(site_id);
CREATE INDEX IF NOT EXISTS idx_service_users_ref ON public.service_users(su_reference);
CREATE INDEX IF NOT EXISTS idx_service_users_ext_ref ON public.service_users(external_reference);
CREATE INDEX IF NOT EXISTS idx_service_users_vulnerable ON public.service_users(vulnerable);
CREATE INDEX IF NOT EXISTS idx_service_users_pep ON public.service_users(personal_evacuation_plan);
CREATE INDEX IF NOT EXISTS idx_service_users_disability_cat ON public.service_users(disability_category);
CREATE INDEX IF NOT EXISTS idx_service_users_gp ON public.service_users(gp_registration);

DROP TRIGGER IF EXISTS trg_service_users_updated_at ON public.service_users;
CREATE TRIGGER trg_service_users_updated_at
  BEFORE UPDATE ON public.service_users
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.service_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_users FROM anon;
GRANT ALL ON public.service_users TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_users TO authenticated;

DROP POLICY IF EXISTS p_service_users_auth_all ON public.service_users;
CREATE POLICY p_service_users_auth_all ON public.service_users
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 9. Service User Contacts
CREATE TABLE IF NOT EXISTS public.service_user_contacts (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  mobile TEXT,
  alternative_phone TEXT,
  email TEXT,
  preferred_contact_method TEXT DEFAULT 'Mobile',
  emergency_contact_name TEXT,
  emergency_contact_relationship TEXT,
  emergency_contact_phone TEXT,
  emergency_contact_email TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_user_contacts_su_id ON public.service_user_contacts(su_id);

DROP TRIGGER IF EXISTS trg_service_user_contacts_updated_at ON public.service_user_contacts;
CREATE TRIGGER trg_service_user_contacts_updated_at
  BEFORE UPDATE ON public.service_user_contacts
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.service_user_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_user_contacts FROM anon;
GRANT ALL ON public.service_user_contacts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_user_contacts TO authenticated;

DROP POLICY IF EXISTS p_service_user_contacts_auth_all ON public.service_user_contacts;
CREATE POLICY p_service_user_contacts_auth_all ON public.service_user_contacts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 10. Service User Household
CREATE TABLE IF NOT EXISTS public.service_user_household (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  date_of_birth DATE,
  relationship TEXT NOT NULL,
  gender TEXT,
  contact TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_user_household_su_id ON public.service_user_household(su_id);

DROP TRIGGER IF EXISTS trg_service_user_household_updated_at ON public.service_user_household;
CREATE TRIGGER trg_service_user_household_updated_at
  BEFORE UPDATE ON public.service_user_household
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.service_user_household ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_user_household FROM anon;
GRANT ALL ON public.service_user_household TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_user_household TO authenticated;

DROP POLICY IF EXISTS p_service_user_household_auth_all ON public.service_user_household;
CREATE POLICY p_service_user_household_auth_all ON public.service_user_household
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 11. Service User Support
CREATE TABLE IF NOT EXISTS public.service_user_support (
  id TEXT PRIMARY KEY,
  support_reference TEXT,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT DEFAULT 'Medium',
  start_date DATE,
  end_date DATE,
  assigned_staff TEXT,
  status TEXT DEFAULT 'Open',
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_user_support_su_id ON public.service_user_support(su_id);
CREATE INDEX IF NOT EXISTS idx_service_user_support_status ON public.service_user_support(status);

DROP TRIGGER IF EXISTS trg_service_user_support_updated_at ON public.service_user_support;
CREATE TRIGGER trg_service_user_support_updated_at
  BEFORE UPDATE ON public.service_user_support
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.service_user_support ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_user_support FROM anon;
GRANT ALL ON public.service_user_support TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_user_support TO authenticated;

DROP POLICY IF EXISTS p_service_user_support_auth_all ON public.service_user_support;
CREATE POLICY p_service_user_support_auth_all ON public.service_user_support
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 12. Service User Documents
CREATE TABLE IF NOT EXISTS public.service_user_documents (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_name TEXT NOT NULL,
  reference_number TEXT,
  issue_date DATE,
  expiry_date DATE,
  verification_status TEXT DEFAULT 'Pending',
  storage_reference TEXT,
  file_url TEXT,
  uploaded_by TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_user_documents_su_id ON public.service_user_documents(su_id);

DROP TRIGGER IF EXISTS trg_service_user_documents_updated_at ON public.service_user_documents;
CREATE TRIGGER trg_service_user_documents_updated_at
  BEFORE UPDATE ON public.service_user_documents
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.service_user_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_user_documents FROM anon;
GRANT ALL ON public.service_user_documents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_user_documents TO authenticated;

DROP POLICY IF EXISTS p_service_user_documents_auth_all ON public.service_user_documents;
CREATE POLICY p_service_user_documents_auth_all ON public.service_user_documents
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 13. Placements
CREATE TABLE IF NOT EXISTS public.placements (
  id TEXT PRIMARY KEY,
  placement_reference TEXT UNIQUE,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  site_id TEXT NOT NULL REFERENCES public.sites(id),
  property_id TEXT NOT NULL REFERENCES public.properties(id),
  room_id TEXT NOT NULL REFERENCES public.property_rooms(id),
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Active',
  placement_type TEXT DEFAULT 'Standard',
  reason TEXT,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_placements_su_id ON public.placements(su_id);
CREATE INDEX IF NOT EXISTS idx_placements_site_id ON public.placements(site_id);
CREATE INDEX IF NOT EXISTS idx_placements_property_id ON public.placements(property_id);
CREATE INDEX IF NOT EXISTS idx_placements_room_id ON public.placements(room_id);
CREATE INDEX IF NOT EXISTS idx_placements_status ON public.placements(status);
CREATE INDEX IF NOT EXISTS idx_placements_ref ON public.placements(placement_reference);

DROP TRIGGER IF EXISTS trg_placements_updated_at ON public.placements;
CREATE TRIGGER trg_placements_updated_at
  BEFORE UPDATE ON public.placements
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.placements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.placements FROM anon;
GRANT ALL ON public.placements TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.placements TO authenticated;

DROP POLICY IF EXISTS p_placements_auth_all ON public.placements;
CREATE POLICY p_placements_auth_all ON public.placements
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 14. Master Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  old_values JSONB DEFAULT '{}'::jsonb,
  new_values JSONB DEFAULT '{}'::jsonb,
  data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.audit_logs FROM anon;
GRANT ALL ON public.audit_logs TO service_role;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;

DROP POLICY IF EXISTS p_audit_logs_auth_select ON public.audit_logs;
CREATE POLICY p_audit_logs_auth_select ON public.audit_logs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS p_audit_logs_auth_insert ON public.audit_logs;
CREATE POLICY p_audit_logs_auth_insert ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- 15. Operational Tables Linkage
ALTER TABLE public.welfare_checks ADD COLUMN IF NOT EXISTS su_id TEXT REFERENCES public.service_users(id) ON DELETE SET NULL;
ALTER TABLE public.welfare_checks ADD COLUMN IF NOT EXISTS property_id TEXT REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.welfare_checks ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_welfare_checks_su_id ON public.welfare_checks(su_id);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_property_id ON public.welfare_checks(property_id);
CREATE INDEX IF NOT EXISTS idx_welfare_checks_room_id ON public.welfare_checks(room_id);

ALTER TABLE public.food_surveys ADD COLUMN IF NOT EXISTS su_id TEXT REFERENCES public.service_users(id) ON DELETE SET NULL;
ALTER TABLE public.food_surveys ADD COLUMN IF NOT EXISTS property_id TEXT REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.food_surveys ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_food_surveys_su_id ON public.food_surveys(su_id);
CREATE INDEX IF NOT EXISTS idx_food_surveys_property_id ON public.food_surveys(property_id);
CREATE INDEX IF NOT EXISTS idx_food_surveys_room_id ON public.food_surveys(room_id);

ALTER TABLE public.room_checks ADD COLUMN IF NOT EXISTS su_id TEXT REFERENCES public.service_users(id) ON DELETE SET NULL;
ALTER TABLE public.room_checks ADD COLUMN IF NOT EXISTS property_id TEXT REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.room_checks ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_room_checks_su_id ON public.room_checks(su_id);
CREATE INDEX IF NOT EXISTS idx_room_checks_property_id ON public.room_checks(property_id);
CREATE INDEX IF NOT EXISTS idx_room_checks_room_id ON public.room_checks(room_id);

-- =====================================================================
-- Security lockdown (audit 2026-10-08) — see db/migrations/013_restrict_direct_table_access.sql
-- Runs last so it overrides the permissive policies created above on every run.
-- =====================================================================
DO $$
DECLARE
  t TEXT;
  locked_tables TEXT[] := ARRAY[
    'welfare_checks', 'food_surveys', 'food_meal_ratings', 'room_checks', 'room_check_items',
    'properties', 'property_rooms', 'property_facilities', 'property_assets',
    'property_compliance', 'property_documents', 'property_contacts',
    'service_users', 'service_user_contacts', 'service_user_household',
    'service_user_support', 'service_user_documents', 'placements'
  ];
BEGIN
  FOREACH t IN ARRAY locked_tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'p_' || t || '_auth_all', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Finance child tables: drop the permissive write-all policy and the anon
-- grant. The site/finance-scoped SELECT policies remain in place.
DO $$
DECLARE
  t TEXT;
  finance_children TEXT[] := ARRAY[
    'finance_bill_items', 'finance_bill_attachments', 'finance_verification_tasks',
    'finance_approval_requests', 'finance_bill_queries', 'finance_reconciliation_records',
    'finance_payment_records', 'finance_bill_status_history', 'finance_workflow_events'
  ];
BEGIN
  FOREACH t IN ARRAY finance_children LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_all_policy', t);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM authenticated', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END $$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations', 'finance_vendors', 'finance_bills', 'finance_verification_profiles',
    'finance_profile_members', 'finance_routing_rules', 'finance_approval_responses',
    'finance_verification_responses', 'finance_query_responses'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "finance_vendors_manage_policy" ON public.finance_vendors;

-- Legacy audit log: signed-in users could insert entries with any identity.
-- =====================================================================
-- 30. Public Transport Enhancements (014)
-- =====================================================================

-- 30.1. Transport Feedback Table
CREATE TABLE IF NOT EXISTS public.transport_feedback (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  reporting_person TEXT NOT NULL,
  transport_type TEXT NOT NULL DEFAULT 'Aspen',
  pickup_location TEXT,
  drop_location TEXT,
  travel_date DATE,
  travel_time TEXT,
  issue_category TEXT NOT NULL,
  issue_description TEXT NOT NULL,
  impact_level TEXT NOT NULL DEFAULT 'Medium',
  impact_explanation TEXT,
  is_resolved BOOLEAN DEFAULT false,
  resolution_comments TEXT,
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transport_feedback_site ON public.transport_feedback(site_name);
CREATE INDEX IF NOT EXISTS idx_transport_feedback_date ON public.transport_feedback(travel_date DESC);
CREATE INDEX IF NOT EXISTS idx_transport_feedback_impact ON public.transport_feedback(impact_level);
CREATE INDEX IF NOT EXISTS idx_transport_feedback_resolved ON public.transport_feedback(is_resolved);

DROP TRIGGER IF EXISTS trg_transport_feedback_updated_at ON public.transport_feedback;
CREATE TRIGGER trg_transport_feedback_updated_at
  BEFORE UPDATE ON public.transport_feedback
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.transport_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transport_feedback FROM anon;
GRANT ALL ON public.transport_feedback TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_feedback TO authenticated;

DROP POLICY IF EXISTS p_transport_feedback_auth_all ON public.transport_feedback;
CREATE POLICY p_transport_feedback_auth_all ON public.transport_feedback
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 30.2. Transport Challenges Table
CREATE TABLE IF NOT EXISTS public.transport_challenges (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  site_manager TEXT,
  reporting_period TEXT NOT NULL,
  guidance_shared BOOLEAN DEFAULT false,
  tracker_in_use BOOLEAN DEFAULT true,
  public_transport_default BOOLEAN DEFAULT true,
  taxi_restricted BOOLEAN DEFAULT true,
  pt_journeys_count INTEGER DEFAULT 0,
  taxi_requests_raised INTEGER DEFAULT 0,
  taxi_requests_approved INTEGER DEFAULT 0,
  taxi_requests_declined INTEGER DEFAULT 0,
  site_challenges TEXT,
  common_issues TEXT,
  team_feedback TEXT,
  has_sg_concerns BOOLEAN DEFAULT false,
  sg_details TEXT,
  comments TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transport_challenges_site ON public.transport_challenges(site_name);
CREATE INDEX IF NOT EXISTS idx_transport_challenges_period ON public.transport_challenges(reporting_period);

DROP TRIGGER IF EXISTS trg_transport_challenges_updated_at ON public.transport_challenges;
CREATE TRIGGER trg_transport_challenges_updated_at
  BEFORE UPDATE ON public.transport_challenges
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.transport_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transport_challenges FROM anon;
GRANT ALL ON public.transport_challenges TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_challenges TO authenticated;

DROP POLICY IF EXISTS p_transport_challenges_auth_all ON public.transport_challenges;
CREATE POLICY p_transport_challenges_auth_all ON public.transport_challenges
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 30.3. Transport Funding Requests Table
CREATE TABLE IF NOT EXISTS public.transport_funding_requests (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  main_app_ref TEXT NOT NULL,
  main_app_initials TEXT NOT NULL,
  group_member TEXT,
  phone TEXT,
  additional_travellers_count INTEGER DEFAULT 0,
  additional_travellers_reason TEXT,
  children_ages TEXT,
  request_datetime TIMESTAMPTZ DEFAULT NOW(),
  appointment_date DATE,
  appointment_time TEXT,
  evidence_url TEXT,
  accommodation_name TEXT,
  accommodation_address TEXT,
  accommodation_postcode TEXT,
  appointment_address TEXT,
  appointment_postcode TEXT,
  appointment_nature TEXT,
  distance_miles NUMERIC(10,2),
  total_cost NUMERIC(10,2),
  transport_method TEXT DEFAULT 'Public Transport',
  has_aspen BOOLEAN DEFAULT false,
  tickets_required INTEGER DEFAULT 1,
  exceptional_criteria TEXT,
  exceptional_details TEXT,
  status TEXT NOT NULL DEFAULT 'Submitted',
  ho_initials TEXT,
  decision TEXT,
  rejection_reason TEXT,
  approved_transport_method TEXT,
  payment_amount NUMERIC(10,2),
  journey_urn TEXT,
  approved_by TEXT,
  approval_date TIMESTAMPTZ,
  internal_comments TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transport_funding_site ON public.transport_funding_requests(site_name);
CREATE INDEX IF NOT EXISTS idx_transport_funding_ref ON public.transport_funding_requests(main_app_ref);
CREATE INDEX IF NOT EXISTS idx_transport_funding_status ON public.transport_funding_requests(status);
CREATE INDEX IF NOT EXISTS idx_transport_funding_urn ON public.transport_funding_requests(journey_urn);

DROP TRIGGER IF EXISTS trg_transport_funding_updated_at ON public.transport_funding_requests;
CREATE TRIGGER trg_transport_funding_updated_at
  BEFORE UPDATE ON public.transport_funding_requests
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.transport_funding_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transport_funding_requests FROM anon;
GRANT ALL ON public.transport_funding_requests TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_funding_requests TO authenticated;

DROP POLICY IF EXISTS p_transport_funding_auth_all ON public.transport_funding_requests;
CREATE POLICY p_transport_funding_auth_all ON public.transport_funding_requests
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =====================================================================
-- 016 — Room Management (individual rooms, beds, assets, inventory)
--
-- NON-DESTRUCTIVE and IDEMPOTENT: safe to run more than once.
-- Run in Supabase Dashboard -> SQL Editor (paste the whole file), or let the server apply it
-- at start-up (the same statements are appended to db/schema.sql).
--
-- Builds on 012 (properties, property_rooms, property_assets, placements).
--
--   property_rooms           + room details: bathroom, accessibility, cleaning, inspection, void/blocked
--   room_beds                individual bed spaces in a room
--   placements               + bed_id (which bed a resident has)
--   property_assets          + tracked-asset details: tag, make/model, PAT/service dates, cost
--   inventory_items          item catalogue (shared by all properties)
--   property_inventory_stock COMMON inventory: stock held at each property (the store room)
--   room_inventory           items placed IN a room (issued from the common stock or added directly)
--   inventory_movements      ledger: issue to room, return to stock, transfer, damaged, lost, purchase...
--   room_kit_templates       standard room kits (e.g. "Standard single") applied to rooms in one click
--   room_issues              defects / repairs / hazards raised against a room
--   room_activity_log        timeline of everything that happens in a room
-- =====================================================================

-- ---------------------------------------------------------------------
-- A. Extend property_rooms
-- ---------------------------------------------------------------------
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS bathroom_type TEXT DEFAULT 'En-suite';
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS accessibility_features TEXT;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS is_accessible BOOLEAN DEFAULT false;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS is_family_room BOOLEAN DEFAULT false;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS gender_restriction TEXT DEFAULT 'None';
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS cleaning_status TEXT DEFAULT 'Clean';
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS last_cleaned_at TIMESTAMPTZ;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS last_inspected_at TIMESTAMPTZ;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS next_inspection_due DATE;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS key_reference TEXT;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS blocked_reason TEXT;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS blocked_until DATE;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS void_since DATE;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS fire_safety_notes TEXT;
ALTER TABLE public.property_rooms ADD COLUMN IF NOT EXISTS kit_template_id TEXT;

CREATE INDEX IF NOT EXISTS idx_property_rooms_cleaning ON public.property_rooms(cleaning_status);

-- ---------------------------------------------------------------------
-- B. Extend property_assets (individually tracked equipment)
-- ---------------------------------------------------------------------
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS asset_tag TEXT;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS supplier TEXT;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS purchase_cost NUMERIC(12,2);
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS last_service_date DATE;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS next_service_due DATE;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS pat_test_date DATE;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS pat_next_due DATE;
ALTER TABLE public.property_assets ADD COLUMN IF NOT EXISTS location_detail TEXT;

CREATE INDEX IF NOT EXISTS idx_property_assets_tag ON public.property_assets(asset_tag);

-- ---------------------------------------------------------------------
-- C. Beds
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_beds (
  id TEXT PRIMARY KEY,
  bed_reference TEXT,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.property_rooms(id) ON DELETE CASCADE,
  bed_label TEXT NOT NULL,
  bed_type TEXT DEFAULT 'Single',
  status TEXT DEFAULT 'Available',            -- Available | Out of Service (occupancy comes from placements.bed_id)
  mattress_condition TEXT DEFAULT 'Good',
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (room_id, bed_label)
);
CREATE INDEX IF NOT EXISTS idx_room_beds_room ON public.room_beds(room_id);
CREATE INDEX IF NOT EXISTS idx_room_beds_property ON public.room_beds(property_id);

ALTER TABLE public.placements ADD COLUMN IF NOT EXISTS bed_id TEXT REFERENCES public.room_beds(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_placements_bed_id ON public.placements(bed_id);

-- ---------------------------------------------------------------------
-- D. Item catalogue (shared) and common stock per property
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id TEXT PRIMARY KEY,
  item_code TEXT UNIQUE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  item_type TEXT NOT NULL DEFAULT 'Stock',    -- Stock (counted) | Asset (tracked one by one)
  unit TEXT DEFAULT 'each',
  default_room_quantity INTEGER DEFAULT 1,
  reorder_level INTEGER DEFAULT 0,
  unit_cost NUMERIC(12,2),
  supplier TEXT,
  requires_serial BOOLEAN DEFAULT false,
  requires_inspection BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  description TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON public.inventory_items(category);

CREATE TABLE IF NOT EXISTS public.property_inventory_stock (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  quantity_on_hand INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  minimum_level INTEGER DEFAULT 0,
  storage_location TEXT,
  last_counted_at TIMESTAMPTZ,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (property_id, item_id)
);
CREATE INDEX IF NOT EXISTS idx_property_stock_property ON public.property_inventory_stock(property_id);
CREATE INDEX IF NOT EXISTS idx_property_stock_item ON public.property_inventory_stock(item_id);

-- ---------------------------------------------------------------------
-- E. Items in rooms
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_inventory (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.property_rooms(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  category TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  condition TEXT DEFAULT 'Good',
  status TEXT DEFAULT 'In Room',              -- In Room | Missing | Damaged | Removed
  serial_number TEXT,
  asset_id TEXT REFERENCES public.property_assets(id) ON DELETE SET NULL,
  issued_date DATE,
  last_checked_at TIMESTAMPTZ,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_room_inventory_room ON public.room_inventory(room_id);
CREATE INDEX IF NOT EXISTS idx_room_inventory_property ON public.room_inventory(property_id);
CREATE INDEX IF NOT EXISTS idx_room_inventory_item ON public.room_inventory(item_id);

-- ---------------------------------------------------------------------
-- F. Stock / room movement ledger
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL,   -- Purchase | Issue to Room | Return to Stock | Room Transfer | Damaged | Lost | Disposed | Stock Count
  item_id TEXT REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  from_room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL,
  to_room_id TEXT REFERENCES public.property_rooms(id) ON DELETE SET NULL,
  reference TEXT,
  reason TEXT,
  performed_by_name TEXT,
  performed_at TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_property ON public.inventory_movements(property_id, performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_item ON public.inventory_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_from_room ON public.inventory_movements(from_room_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_to_room ON public.inventory_movements(to_room_id);

-- ---------------------------------------------------------------------
-- G. Standard room kits
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_kit_templates (
  id TEXT PRIMARY KEY,
  template_name TEXT NOT NULL,
  room_type TEXT,
  description TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,    -- [{ "itemId": "inv-...", "quantity": 1 }]
  is_active BOOLEAN DEFAULT true,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- H. Room issues (defects / repairs / hazards)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_issues (
  id TEXT PRIMARY KEY,
  issue_reference TEXT,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.property_rooms(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Maintenance',
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Open',                 -- Open | In Progress | Resolved | Closed
  description TEXT,
  reported_by TEXT,
  reported_at TIMESTAMPTZ DEFAULT NOW(),
  assigned_to TEXT,
  due_date DATE,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  cost NUMERIC(12,2),
  blocks_room BOOLEAN DEFAULT false,
  maintenance_record_id TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_room_issues_room ON public.room_issues(room_id);
CREATE INDEX IF NOT EXISTS idx_room_issues_property_status ON public.room_issues(property_id, status);

-- ---------------------------------------------------------------------
-- I. Room activity timeline
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_activity_log (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.property_rooms(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,                -- Note | Status Change | Cleaning | Inspection | Maintenance | Inventory | Placement | Issue
  title TEXT,
  details TEXT,
  performed_by_name TEXT,
  performed_at TIMESTAMPTZ DEFAULT NOW(),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_room_activity_room ON public.room_activity_log(room_id, performed_at DESC);

-- ---------------------------------------------------------------------
-- J. updated_at triggers, and access: only the server (service_role) reads/writes these
--    tables; the browser goes through /api which applies site isolation (same as 013).
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  new_tables TEXT[] := ARRAY[
    'room_beds', 'inventory_items', 'property_inventory_stock', 'room_inventory',
    'inventory_movements', 'room_kit_templates', 'room_issues', 'room_activity_log'
  ];
BEGIN
  FOREACH t IN ARRAY new_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_updated_at', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column()', 'trg_' || t || '_updated_at', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- K. Starter catalogue and room kits (safe to re-run; edit freely in the app afterwards)
-- ---------------------------------------------------------------------
INSERT INTO public.inventory_items
  (id, item_code, item_name, category, item_type, unit, default_room_quantity, reorder_level, requires_serial, requires_inspection, description)
VALUES
  ('inv-bed-single',      'FRN-001', 'Single bed frame',            'Furniture',  'Stock', 'each', 1, 2, false, false, 'Single bed frame'),
  ('inv-mattress',        'FRN-002', 'Mattress (fire retardant)',   'Furniture',  'Stock', 'each', 1, 4, false, true,  'Fire-retardant mattress'),
  ('inv-wardrobe',        'FRN-003', 'Wardrobe',                    'Furniture',  'Stock', 'each', 1, 1, false, false, NULL),
  ('inv-bedside',         'FRN-004', 'Bedside cabinet',             'Furniture',  'Stock', 'each', 1, 2, false, false, NULL),
  ('inv-desk',            'FRN-005', 'Desk',                        'Furniture',  'Stock', 'each', 1, 1, false, false, NULL),
  ('inv-chair',           'FRN-006', 'Chair',                       'Furniture',  'Stock', 'each', 1, 2, false, false, NULL),
  ('inv-drawers',         'FRN-007', 'Chest of drawers',            'Furniture',  'Stock', 'each', 1, 1, false, false, NULL),
  ('inv-bedlinen',        'BED-001', 'Bed linen set',               'Bedding',    'Stock', 'set',  2, 10, false, false, 'Fitted sheet + duvet cover + pillowcase'),
  ('inv-duvet',           'BED-002', 'Duvet',                       'Bedding',    'Stock', 'each', 1, 6, false, false, NULL),
  ('inv-pillow',          'BED-003', 'Pillow',                      'Bedding',    'Stock', 'each', 1, 6, false, false, NULL),
  ('inv-mattress-prot',   'BED-004', 'Mattress protector',          'Bedding',    'Stock', 'each', 1, 6, false, false, NULL),
  ('inv-blanket',         'BED-005', 'Blanket',                     'Bedding',    'Stock', 'each', 1, 4, false, false, NULL),
  ('inv-towel-set',       'BTH-001', 'Towel set',                   'Bathroom',   'Stock', 'set',  1, 10, false, false, 'Bath towel + hand towel'),
  ('inv-shower-curtain',  'BTH-002', 'Shower curtain',              'Bathroom',   'Stock', 'each', 1, 2, false, false, NULL),
  ('inv-bin',             'BTH-003', 'Waste bin',                   'Bathroom',   'Stock', 'each', 1, 4, false, false, NULL),
  ('inv-curtains',        'WND-001', 'Curtains / blind',            'Windows',    'Stock', 'each', 1, 2, false, false, NULL),
  ('inv-smoke-detector',  'SAF-001', 'Smoke detector',              'Fire Safety','Asset', 'each', 1, 2, true,  true,  'Tracked: test weekly'),
  ('inv-heat-detector',   'SAF-002', 'Heat detector',               'Fire Safety','Asset', 'each', 1, 1, true,  true,  NULL),
  ('inv-fire-blanket',    'SAF-003', 'Fire blanket',                'Fire Safety','Asset', 'each', 0, 1, false, true,  NULL),
  ('inv-door-closer',     'SAF-004', 'Fire door closer',            'Fire Safety','Asset', 'each', 1, 1, false, true,  NULL),
  ('inv-tv',              'ELC-001', 'Television',                  'Electrical', 'Asset', 'each', 0, 1, true,  true,  'PAT tested'),
  ('inv-fridge',          'ELC-002', 'Mini fridge',                 'Electrical', 'Asset', 'each', 0, 1, true,  true,  'PAT tested'),
  ('inv-lamp',            'ELC-003', 'Lamp',                        'Electrical', 'Asset', 'each', 1, 2, false, true,  'PAT tested'),
  ('inv-mirror',          'MSC-001', 'Mirror',                      'Other',      'Stock', 'each', 1, 1, false, false, NULL),
  ('inv-room-key',        'MSC-002', 'Room key / key card',         'Other',      'Stock', 'each', 2, 4, false, false, NULL),
  ('inv-welcome-pack',    'MSC-003', 'Welcome pack',                'Other',      'Stock', 'each', 1, 10, false, false, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO public.room_kit_templates (id, template_name, room_type, description, items)
VALUES
  ('kit-single', 'Standard single room', 'Single', 'Bed, bedding, storage, safety and bathroom basics for one resident',
   '[{"itemId":"inv-bed-single","quantity":1},{"itemId":"inv-mattress","quantity":1},{"itemId":"inv-mattress-prot","quantity":1},{"itemId":"inv-bedlinen","quantity":2},{"itemId":"inv-duvet","quantity":1},{"itemId":"inv-pillow","quantity":1},{"itemId":"inv-towel-set","quantity":1},{"itemId":"inv-wardrobe","quantity":1},{"itemId":"inv-bedside","quantity":1},{"itemId":"inv-chair","quantity":1},{"itemId":"inv-curtains","quantity":1},{"itemId":"inv-bin","quantity":1},{"itemId":"inv-smoke-detector","quantity":1},{"itemId":"inv-room-key","quantity":2}]'::jsonb),
  ('kit-twin', 'Standard twin room', 'Twin', 'Two beds with matching bedding and storage',
   '[{"itemId":"inv-bed-single","quantity":2},{"itemId":"inv-mattress","quantity":2},{"itemId":"inv-mattress-prot","quantity":2},{"itemId":"inv-bedlinen","quantity":4},{"itemId":"inv-duvet","quantity":2},{"itemId":"inv-pillow","quantity":2},{"itemId":"inv-towel-set","quantity":2},{"itemId":"inv-wardrobe","quantity":2},{"itemId":"inv-bedside","quantity":2},{"itemId":"inv-chair","quantity":2},{"itemId":"inv-curtains","quantity":1},{"itemId":"inv-bin","quantity":1},{"itemId":"inv-smoke-detector","quantity":1},{"itemId":"inv-room-key","quantity":2}]'::jsonb),
  ('kit-family', 'Family room', 'Family', 'Family room: four beds, extra storage',
   '[{"itemId":"inv-bed-single","quantity":4},{"itemId":"inv-mattress","quantity":4},{"itemId":"inv-mattress-prot","quantity":4},{"itemId":"inv-bedlinen","quantity":8},{"itemId":"inv-duvet","quantity":4},{"itemId":"inv-pillow","quantity":4},{"itemId":"inv-towel-set","quantity":4},{"itemId":"inv-wardrobe","quantity":2},{"itemId":"inv-drawers","quantity":1},{"itemId":"inv-bedside","quantity":2},{"itemId":"inv-chair","quantity":2},{"itemId":"inv-curtains","quantity":1},{"itemId":"inv-bin","quantity":2},{"itemId":"inv-smoke-detector","quantity":1},{"itemId":"inv-room-key","quantity":2}]'::jsonb)
ON CONFLICT DO NOTHING;

-- =====================================================================
-- Handy queries to paste into the SQL editor
-- =====================================================================
-- Rooms with occupancy, beds, open issues and items for one property:
--   SELECT r.room_number, r.room_name, r.room_type, r.floor, r.status, r.occupancy_status, r.capacity,
--          (SELECT COUNT(*) FROM public.placements p WHERE p.room_id = r.id AND p.status = 'Active') AS residents,
--          (SELECT COUNT(*) FROM public.room_beds b WHERE b.room_id = r.id) AS beds,
--          (SELECT COUNT(*) FROM public.room_issues i WHERE i.room_id = r.id AND i.status IN ('Open','In Progress')) AS open_issues,
--          (SELECT COALESCE(SUM(quantity),0) FROM public.room_inventory ri WHERE ri.room_id = r.id AND ri.status = 'In Room') AS items_in_room
--   FROM public.property_rooms r WHERE r.property_id = '<PROPERTY ID>' ORDER BY r.room_number;
--
-- Everything inside one room:
--   SELECT item_name, category, quantity, condition, status FROM public.room_inventory WHERE room_id = '<ROOM ID>' ORDER BY category, item_name;
--   SELECT asset_tag, asset_name, serial_number, condition, pat_next_due FROM public.property_assets WHERE room_id = '<ROOM ID>';
--
-- Common stock below its minimum level:
--   SELECT p.property_name, i.item_name, s.quantity_on_hand, s.minimum_level
--   FROM public.property_inventory_stock s
--   JOIN public.inventory_items i ON i.id = s.item_id
--   JOIN public.properties p ON p.id = s.property_id
--   WHERE s.quantity_on_hand < s.minimum_level ORDER BY p.property_name, i.item_name;

-- =====================================================================
-- 52. CRM Updates & New Modules
-- =====================================================================
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS reported_time TEXT;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS actual_closed_time TEXT;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS before_picture_url TEXT;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS before_picture_date TEXT;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS after_picture_url TEXT;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS after_picture_date TEXT;

-- Maintenance "Complete By" as a real column (migration 033). The same value is still kept as
-- closeDueDate in the JSON held in notes; stored times are UK wall-clock times.
CREATE OR REPLACE FUNCTION public.sd_uk_local_to_timestamptz(p_value TEXT)
RETURNS TIMESTAMPTZ LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF p_value IS NULL OR p_value !~ '^\d{4}-\d{2}-\d{2}([ T]\d{1,2}:\d{2})?' THEN
    RETURN NULL;
  END IF;
  IF p_value ~ '^\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}' THEN
    RETURN (replace(substring(p_value from '^\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}'), 'T', ' '))::timestamp AT TIME ZONE 'Europe/London';
  END IF;
  RETURN ((substring(p_value from '^\d{4}-\d{2}-\d{2}'))::date + TIME '23:59') AT TIME ZONE 'Europe/London';
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;
ALTER TABLE public.maintenance_records ADD COLUMN IF NOT EXISTS complete_by TIMESTAMPTZ;
UPDATE public.maintenance_records
   SET complete_by = public.sd_uk_local_to_timestamptz(substring(notes from '"closeDueDate":"([^"]+)"'))
 WHERE complete_by IS NULL
   AND notes LIKE '{%'
   AND notes LIKE '%"closeDueDate":"2%';
CREATE INDEX IF NOT EXISTS idx_maintenance_records_complete_by
  ON public.maintenance_records (complete_by)
  WHERE complete_by IS NOT NULL AND defect_status IS DISTINCT FROM 'Completed';

ALTER TABLE public.dispersal_records ADD COLUMN IF NOT EXISTS type_of_dispersal TEXT DEFAULT 'Dispersal';
ALTER TABLE public.ir_records ADD COLUMN IF NOT EXISTS witnesses TEXT;
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS further_updates TEXT;

UPDATE public.role_permissions 
SET can_edit_records = TRUE, updated_at = NOW() 
WHERE id = 'Staff' OR role = 'Staff';

-- 53. MH-Complaint Welfare Checks Table
CREATE TABLE IF NOT EXISTS public.mh_complaint_welfare_checks (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  site_name TEXT NOT NULL,
  room_or_flat_no TEXT,
  name TEXT NOT NULL,
  dob TEXT,
  port_or_nass_ref TEXT,
  mh_ticket_ref TEXT NOT NULL,
  complaint_category TEXT,
  complaint_details TEXT NOT NULL,
  action_taken TEXT,
  status TEXT DEFAULT 'Open',
  duty_staff TEXT,
  notes TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 54. Daily Laundry Logs Table
CREATE TABLE IF NOT EXISTS public.daily_laundry_logs (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  site TEXT NOT NULL,
  house TEXT,
  room_no TEXT NOT NULL,
  quantity_received TEXT NOT NULL,
  batches TEXT NOT NULL DEFAULT '1',
  done_by TEXT NOT NULL,
  remarks TEXT,
  logged_by TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 55. Housekeeping Logs Table
CREATE TABLE IF NOT EXISTS public.housekeeping_logs (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  site TEXT NOT NULL,
  communal_areas_swept_mopped BOOLEAN DEFAULT true,
  windows_wiped BOOLEAN DEFAULT true,
  furniture_dusted BOOLEAN DEFAULT true,
  staff_toilets_cleaned BOOLEAN DEFAULT true,
  mirrors_cleaned BOOLEAN DEFAULT true,
  fridges_cleaned BOOLEAN DEFAULT false,
  lifts_stairs_cleaned BOOLEAN DEFAULT false,
  offices_cleaned BOOLEAN DEFAULT false,
  inspected_by TEXT NOT NULL,
  notes TEXT,
  room_logs JSONB DEFAULT '[]'::jsonb,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 56. Housekeeping Room Logs Table
CREATE TABLE IF NOT EXISTS public.housekeeping_room_logs (
  id TEXT PRIMARY KEY,
  housekeeping_id TEXT REFERENCES public.housekeeping_logs(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  site TEXT NOT NULL,
  room_no TEXT NOT NULL,
  shower_heads BOOLEAN DEFAULT true,
  bedding BOOLEAN DEFAULT true,
  washroom BOOLEAN DEFAULT true,
  floor BOOLEAN DEFAULT true,
  cleaned_by TEXT NOT NULL,
  notes TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 57. Food Consumption Daily Reports Table
CREATE TABLE IF NOT EXISTS public.food_consumption_reports (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  site TEXT NOT NULL,
  feedback_comments TEXT,
  reported_by TEXT,
  items JSONB DEFAULT '[]'::jsonb,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 58. Food Box Requests & Complaints Table
CREATE TABLE IF NOT EXISTS public.food_box_requests (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  site TEXT NOT NULL,
  room_no TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Request',
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'Pending',
  logged_by TEXT,
  remarks TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

NOTIFY pgrst, 'reload schema';




-- =====================================================================
-- 020: GP registrations, PEEP plans, SU attendance and absence follow-ups
-- (same as db/migrations/020_gp_registrations_peep_attendance.sql)
-- =====================================================================
-- =====================================================================
-- 020: GP registrations, PEEP plans, SU attendance and absence follow-ups
--
-- Design notes
--  * service_users.id is TEXT in this database, so every su_id here is TEXT with a foreign key to
--    public.service_users(id). (A UUID column could not reference it.)
--  * Name, DOB, port reference and room are NOT copied into these tables: they are read from the Service User
--    master / active placement, so a change there shows everywhere without a second update.
--  * Sensitive tables are granted to signed-in users only (role "authenticated"), never to "anon".
--  * Safe to re-run. Nothing here changes or deletes existing data.
--
-- Rollback (only if nothing has been recorded yet):
--   DROP TABLE IF EXISTS public.absence_followups, public.su_attendance_records,
--     public.peep_plan_history, public.peep_plans, public.gp_registrations;
-- =====================================================================

-- ---------------------------------------------------------------------
-- GP registrations: one current registration per Service User
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gp_registrations (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  gp_practice TEXT,
  pharmacy TEXT,
  nhs_number TEXT,
  notes TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT gp_registrations_one_per_su UNIQUE (su_id),
  -- NHS numbers are kept as text; when given they must be 10 digits (spaces allowed)
  CONSTRAINT gp_registrations_nhs_format CHECK (nhs_number IS NULL OR nhs_number = '' OR regexp_replace(nhs_number, '\s', '', 'g') ~ '^[0-9]{10}$')
);
CREATE INDEX IF NOT EXISTS idx_gp_registrations_su ON public.gp_registrations(su_id);

-- ---------------------------------------------------------------------
-- PEEP plans (Personal Emergency Evacuation Plan) and their change history
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.peep_plans (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  mobility_type TEXT,
  risk_level TEXT NOT NULL,
  companion TEXT,
  emergency_alarm TEXT,
  assistance TEXT,
  evacuation_procedure TEXT,
  safe_exit_routes TEXT,
  developed_by TEXT,
  plan_date DATE,
  review_date DATE,
  last_reviewed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'Active',
  version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT peep_plans_risk_level CHECK (risk_level IN ('Low', 'Medium', 'High')),
  CONSTRAINT peep_plans_status CHECK (status IN ('Active', 'Archived'))
);
CREATE INDEX IF NOT EXISTS idx_peep_plans_su ON public.peep_plans(su_id);
CREATE INDEX IF NOT EXISTS idx_peep_plans_review ON public.peep_plans(review_date);
-- Only one active plan per resident
CREATE UNIQUE INDEX IF NOT EXISTS uq_peep_plans_one_active_per_su ON public.peep_plans(su_id) WHERE status = 'Active';

CREATE TABLE IF NOT EXISTS public.peep_plan_history (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  su_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  change_type TEXT NOT NULL,            -- Created | Updated | Reviewed | Archived
  snapshot JSONB NOT NULL,              -- the plan as it was saved
  changed_fields TEXT,
  changed_by TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_peep_history_plan ON public.peep_plan_history(plan_id, changed_at DESC);

-- ---------------------------------------------------------------------
-- Attendance: one record per resident per day. No record = "Not recorded", never an absence.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_attendance_records (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  attendance_status TEXT NOT NULL,
  additional_notes TEXT,
  recorded_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_attendance_status CHECK (attendance_status IN ('Present', 'Absent')),
  CONSTRAINT su_attendance_one_per_day UNIQUE (su_id, attendance_date)
);
CREATE INDEX IF NOT EXISTS idx_su_attendance_date ON public.su_attendance_records(attendance_date);
CREATE INDEX IF NOT EXISTS idx_su_attendance_su_date ON public.su_attendance_records(su_id, attendance_date DESC);

-- ---------------------------------------------------------------------
-- Absence follow-ups: persistent, one per absence episode and threshold
-- (episode = the resident + the first day of the unbroken run of recorded absences)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.absence_followups (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  absence_start_date DATE NOT NULL,
  threshold_days INTEGER NOT NULL,
  threshold_reached_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  consecutive_days INTEGER,
  status TEXT NOT NULL DEFAULT 'Open',
  assigned_to TEXT,
  follow_up_notes TEXT,
  action_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  due_date DATE,
  last_action_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT absence_followups_status CHECK (status IN ('Open', 'In Progress', 'Resolved')),
  CONSTRAINT absence_followups_threshold CHECK (threshold_days > 0),
  CONSTRAINT absence_followups_one_per_episode UNIQUE (su_id, absence_start_date, threshold_days)
);
CREATE INDEX IF NOT EXISTS idx_absence_followups_status ON public.absence_followups(status);

-- ---------------------------------------------------------------------
-- updated_at triggers, RLS and access (signed-in users only)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY['gp_registrations', 'peep_plans', 'peep_plan_history', 'su_attendance_records', 'absence_followups'];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF t <> 'peep_plan_history' THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_updated_at', t);
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column()', 'trg_' || t || '_updated_at', t);
    END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT ALL ON public.%I TO authenticated, service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'auth_all_' || t, t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', 'auth_all_' || t, t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- (same as db/migrations/021_su_enhancements.sql)
-- =====================================================================
-- =====================================================================
-- 021: HC2, Oyster cards, per-SU meals, education, family groups, SU archive approval
--
-- Design notes
--  * service_users.id is TEXT, so every su_id is TEXT with a foreign key to public.service_users(id).
--  * Additive only: new tables, new columns with defaults, new triggers/functions. No data is changed or deleted.
--  * All new tables are reachable only by the server (service_role); the browser goes through /api, which enforces
--    roles and site scope (same model as migration 013).
--  * Archive approval is enforced IN THE DATABASE: a trigger on service_users refuses any change to status
--    'Archived' / archive_status unless it is made by the request/decision functions below, and those functions
--    refuse a decision by the requester. The functions run in one transaction and lock the rows they change.
--  * Safe to re-run.
--
-- Rollback (only if nothing has been recorded yet):
--   DROP FUNCTION IF EXISTS public.replace_oyster_card(TEXT,TEXT,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.request_su_archive(TEXT,TEXT,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT);
--   DROP TRIGGER IF EXISTS trg_service_users_archive_guard ON public.service_users;
--   DROP TABLE IF EXISTS public.su_archive_requests, public.family_members, public.family_groups,
--     public.su_education_details, public.su_meal_record_history, public.su_meal_records,
--     public.oyster_card_events, public.oyster_cards, public.su_hc2_details;
--   ALTER TABLE public.service_users DROP COLUMN IF EXISTS archive_status, DROP COLUMN IF EXISTS archived_at,
--     DROP COLUMN IF EXISTS archived_pre_status;
-- =====================================================================

-- ---------------------------------------------------------------------
-- service_users: archive state, kept separate from the operational status
-- ---------------------------------------------------------------------
ALTER TABLE public.service_users ADD COLUMN IF NOT EXISTS archive_status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.service_users ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE public.service_users ADD COLUMN IF NOT EXISTS archived_pre_status TEXT;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'service_users_archive_status_check') THEN
    ALTER TABLE public.service_users ADD CONSTRAINT service_users_archive_status_check
      CHECK (archive_status IN ('Active', 'Pending approval', 'Archived', 'Restoration pending'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_service_users_archive_status ON public.service_users(archive_status);

-- ---------------------------------------------------------------------
-- Feature 1: HC2 details (one current record per SU). Document lives in a private bucket.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_hc2_details (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  reference_number TEXT,
  issue_date DATE,
  expiry_date DATE,
  status TEXT NOT NULL DEFAULT 'Not applied',
  notes TEXT,
  document_path TEXT,
  document_name TEXT,
  document_uploaded_at TIMESTAMPTZ,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_hc2_one_per_su UNIQUE (su_id),
  CONSTRAINT su_hc2_status CHECK (status IN ('Not applied', 'Applied', 'Issued', 'Active', 'Expired', 'Rejected', 'Renewal due')),
  CONSTRAINT su_hc2_dates CHECK (issue_date IS NULL OR expiry_date IS NULL OR expiry_date >= issue_date)
);
CREATE INDEX IF NOT EXISTS idx_su_hc2_expiry ON public.su_hc2_details(expiry_date);

-- ---------------------------------------------------------------------
-- Feature 2: Oyster cards. Every card issue is its own row; history is never overwritten.
-- Balance is a manual record only (no integration exists to verify it).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.oyster_cards (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  card_ref TEXT NOT NULL,
  issued_date DATE NOT NULL,
  issued_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Issued',
  recorded_balance NUMERIC(8,2),
  balance_recorded_at TIMESTAMPTZ,
  notes TEXT,
  replaces_card_id TEXT REFERENCES public.oyster_cards(id) ON DELETE SET NULL,
  replacement_reason TEXT,
  returned_date DATE,
  return_notes TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT oyster_status CHECK (status IN ('Issued', 'Active', 'Lost', 'Replaced', 'Returned', 'Deactivated')),
  CONSTRAINT oyster_ref_not_blank CHECK (length(btrim(card_ref)) > 0),
  CONSTRAINT oyster_balance_nonneg CHECK (recorded_balance IS NULL OR recorded_balance >= 0),
  CONSTRAINT oyster_returned_needs_date CHECK (status <> 'Returned' OR returned_date IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_oyster_cards_su ON public.oyster_cards(su_id, issued_date DESC);
-- The same physical card cannot be live for two issues at once
CREATE UNIQUE INDEX IF NOT EXISTS uq_oyster_live_card_ref ON public.oyster_cards(lower(btrim(card_ref))) WHERE status IN ('Issued', 'Active');

CREATE TABLE IF NOT EXISTS public.oyster_card_events (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES public.oyster_cards(id) ON DELETE CASCADE,
  su_id TEXT NOT NULL,
  event_type TEXT NOT NULL,           -- Issued | Status changed | Updated
  from_status TEXT,
  to_status TEXT,
  details TEXT,
  changed_by TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_oyster_events_card ON public.oyster_card_events(card_id, changed_at DESC);

CREATE OR REPLACE FUNCTION public.oyster_card_event_trigger() RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.oyster_card_events (id, card_id, su_id, event_type, to_status, details, changed_by)
    VALUES ('oce-' || gen_random_uuid()::text, NEW.id, NEW.su_id, 'Issued', NEW.status, NEW.notes, COALESCE(NEW.updated_by, NEW.created_by));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.oyster_card_events (id, card_id, su_id, event_type, from_status, to_status, details, changed_by)
    VALUES ('oce-' || gen_random_uuid()::text, NEW.id, NEW.su_id, 'Status changed', OLD.status, NEW.status,
            COALESCE(NULLIF(NEW.replacement_reason, ''), NULLIF(NEW.return_notes, ''), NEW.notes), NEW.updated_by);
  ELSIF NEW.card_ref IS DISTINCT FROM OLD.card_ref OR NEW.recorded_balance IS DISTINCT FROM OLD.recorded_balance
        OR NEW.notes IS DISTINCT FROM OLD.notes THEN
    INSERT INTO public.oyster_card_events (id, card_id, su_id, event_type, from_status, to_status, details, changed_by)
    VALUES ('oce-' || gen_random_uuid()::text, NEW.id, NEW.su_id, 'Updated', OLD.status, NEW.status,
            CASE WHEN NEW.recorded_balance IS DISTINCT FROM OLD.recorded_balance
                 THEN 'Recorded balance changed from ' || COALESCE(OLD.recorded_balance::text, 'none') || ' to ' || COALESCE(NEW.recorded_balance::text, 'none')
                 ELSE 'Details updated' END, NEW.updated_by);
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_oyster_cards_events ON public.oyster_cards;
CREATE TRIGGER trg_oyster_cards_events AFTER INSERT OR UPDATE ON public.oyster_cards FOR EACH ROW EXECUTE PROCEDURE public.oyster_card_event_trigger();

-- Replace a card in one transaction: the old card is closed (Replaced or Lost) and the new one issued, linked to it.
CREATE OR REPLACE FUNCTION public.replace_oyster_card(p_old_card_id TEXT, p_new_card_ref TEXT, p_reason TEXT, p_old_status TEXT, p_user TEXT)
RETURNS public.oyster_cards AS $$
DECLARE
  old_card public.oyster_cards;
  new_card public.oyster_cards;
BEGIN
  IF p_old_status NOT IN ('Replaced', 'Lost') THEN RAISE EXCEPTION 'The old card must be marked Replaced or Lost' USING ERRCODE = '22023'; END IF;
  IF p_new_card_ref IS NULL OR length(btrim(p_new_card_ref)) = 0 THEN RAISE EXCEPTION 'The new card reference is required' USING ERRCODE = '22023'; END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) < 3 THEN RAISE EXCEPTION 'A replacement reason is required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO old_card FROM public.oyster_cards WHERE id = p_old_card_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Card not found' USING ERRCODE = 'P0002'; END IF;
  IF old_card.status NOT IN ('Issued', 'Active', 'Lost') THEN RAISE EXCEPTION 'Only a live or lost card can be replaced' USING ERRCODE = '23505'; END IF;
  IF lower(btrim(p_new_card_ref)) = lower(btrim(old_card.card_ref)) THEN RAISE EXCEPTION 'The new card reference must be different from the old one' USING ERRCODE = '22023'; END IF;

  UPDATE public.oyster_cards SET status = p_old_status, replacement_reason = btrim(p_reason), updated_by = p_user WHERE id = p_old_card_id;
  INSERT INTO public.oyster_cards (id, su_id, card_ref, issued_date, issued_by, status, replaces_card_id, replacement_reason, created_by, updated_by)
  VALUES ('oys-' || gen_random_uuid()::text, old_card.su_id, btrim(p_new_card_ref), CURRENT_DATE, p_user, 'Issued', p_old_card_id, btrim(p_reason), p_user, p_user)
  RETURNING * INTO new_card;
  RETURN new_card;
END; $$ LANGUAGE plpgsql;
REVOKE ALL ON FUNCTION public.replace_oyster_card(TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_oyster_card(TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;

-- ---------------------------------------------------------------------
-- Feature 3: per-SU meals. One row per SU, date and meal. Provision and consumption are separate statuses.
-- "No row" means not yet recorded; the UI shows it as Pending.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_meal_records (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_period TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  notes TEXT,
  recorded_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_meal_period CHECK (meal_period IN ('Breakfast', 'Lunch', 'Dinner')),
  CONSTRAINT su_meal_status CHECK (status IN ('Pending', 'Provided', 'Accepted', 'Declined', 'Not available', 'Not applicable')),
  CONSTRAINT su_meal_one_per_slot UNIQUE (su_id, meal_date, meal_period)
);
CREATE INDEX IF NOT EXISTS idx_su_meal_date ON public.su_meal_records(meal_date);

CREATE TABLE IF NOT EXISTS public.su_meal_record_history (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL REFERENCES public.su_meal_records(id) ON DELETE CASCADE,
  su_id TEXT NOT NULL,
  meal_date DATE NOT NULL,
  meal_period TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  notes TEXT,
  changed_by TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_su_meal_history_record ON public.su_meal_record_history(record_id, changed_at DESC);

CREATE OR REPLACE FUNCTION public.su_meal_history_trigger() RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.notes IS DISTINCT FROM OLD.notes THEN
    INSERT INTO public.su_meal_record_history (id, record_id, su_id, meal_date, meal_period, from_status, to_status, notes, changed_by)
    VALUES ('smh-' || gen_random_uuid()::text, NEW.id, NEW.su_id, NEW.meal_date, NEW.meal_period,
            CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END, NEW.status, NEW.notes, COALESCE(NEW.updated_by, NEW.recorded_by));
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_su_meal_history ON public.su_meal_records;
CREATE TRIGGER trg_su_meal_history AFTER INSERT OR UPDATE ON public.su_meal_records FOR EACH ROW EXECUTE PROCEDURE public.su_meal_history_trigger();

-- ---------------------------------------------------------------------
-- Feature 4: education. One row per school placement, so a change of school keeps the old row (is_current = false).
-- No row = not recorded. 'Not enrolled' is a confirmed status, distinct from missing information.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_education_details (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  school_name TEXT,
  school_address TEXT,
  school_contact TEXT,
  year_group TEXT,
  education_status TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_education_status CHECK (education_status IN ('Not enrolled', 'Application in progress', 'Enrolled', 'Details pending', 'No longer attending')),
  CONSTRAINT su_education_dates CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date),
  CONSTRAINT su_education_enrolled_needs_school CHECK (education_status <> 'Enrolled' OR length(btrim(COALESCE(school_name, ''))) > 0)
);
CREATE INDEX IF NOT EXISTS idx_su_education_su ON public.su_education_details(su_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_su_education_one_current ON public.su_education_details(su_id) WHERE is_current;

-- ---------------------------------------------------------------------
-- Feature 5: family groups link existing SUs. Removing a member keeps the row (status 'Removed') as history.
-- An SU can be in only one active family, so an incorrect second link is refused by the database.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.family_groups (
  id TEXT PRIMARY KEY,
  family_ref TEXT,
  display_name TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  notes TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT family_groups_status CHECK (status IN ('Active', 'Closed'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_family_groups_ref ON public.family_groups(lower(btrim(family_ref))) WHERE family_ref IS NOT NULL AND btrim(family_ref) <> '';

CREATE TABLE IF NOT EXISTS public.family_members (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES public.family_groups(id) ON DELETE CASCADE,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  relationship TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  removal_reason TEXT,
  added_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT family_members_status CHECK (status IN ('Active', 'Removed')),
  CONSTRAINT family_members_removed_has_date CHECK (status <> 'Removed' OR left_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_family_members_family ON public.family_members(family_id);
CREATE INDEX IF NOT EXISTS idx_family_members_su ON public.family_members(su_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_family_members_one_active_family ON public.family_members(su_id) WHERE status = 'Active';

-- ---------------------------------------------------------------------
-- Feature 6: archive / restore requests
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_archive_requests (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL DEFAULT 'Archive',
  status TEXT NOT NULL DEFAULT 'Pending',
  reason TEXT NOT NULL,
  requested_by_id TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_by_id TEXT,
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  decision_reason TEXT,
  prior_su_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_archive_type CHECK (request_type IN ('Archive', 'Restore')),
  CONSTRAINT su_archive_status CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
  CONSTRAINT su_archive_reason CHECK (length(btrim(reason)) >= 3),
  CONSTRAINT su_archive_decided_fields CHECK (status = 'Pending' OR (decided_by_id IS NOT NULL AND decided_at IS NOT NULL)),
  CONSTRAINT su_archive_rejection_reason CHECK (status <> 'Rejected' OR length(btrim(COALESCE(decision_reason, ''))) >= 3),
  -- Separation of duties: nobody approves or rejects their own request (cancelling their own is allowed)
  CONSTRAINT su_archive_no_self_decision CHECK (status NOT IN ('Approved', 'Rejected') OR decided_by_id <> requested_by_id)
);
CREATE INDEX IF NOT EXISTS idx_su_archive_su ON public.su_archive_requests(su_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_su_archive_status ON public.su_archive_requests(status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_su_archive_one_pending ON public.su_archive_requests(su_id) WHERE status = 'Pending';

-- Guard: the archive columns and the 'Archived' status can only be changed by the workflow functions below
CREATE OR REPLACE FUNCTION public.service_users_archive_guard() RETURNS TRIGGER AS $$
DECLARE
  in_workflow BOOLEAN := COALESCE(current_setting('app.su_archive_workflow', true), '') = 'on';
BEGIN
  IF in_workflow THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'Archived' OR NEW.archive_status <> 'Active' THEN
      RAISE EXCEPTION 'Service users cannot be created as archived' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.archive_status IS DISTINCT FROM OLD.archive_status
       OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
       OR NEW.archived_pre_status IS DISTINCT FROM OLD.archived_pre_status
       OR (NEW.status IS DISTINCT FROM OLD.status AND (NEW.status = 'Archived' OR OLD.status = 'Archived')) THEN
      RAISE EXCEPTION 'Archiving and restoring a service user requires an approved request' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_service_users_archive_guard ON public.service_users;
CREATE TRIGGER trg_service_users_archive_guard BEFORE INSERT OR UPDATE ON public.service_users
  FOR EACH ROW EXECUTE PROCEDURE public.service_users_archive_guard();

-- Raise an archive or restore request (atomic; locks the SU row so simultaneous requests are serialised)
CREATE OR REPLACE FUNCTION public.request_su_archive(p_su_id TEXT, p_type TEXT, p_reason TEXT, p_user_id TEXT, p_user_name TEXT)
RETURNS public.su_archive_requests AS $$
DECLARE
  su RECORD;
  req public.su_archive_requests;
BEGIN
  IF p_type NOT IN ('Archive', 'Restore') THEN RAISE EXCEPTION 'Invalid request type' USING ERRCODE = '22023'; END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) < 3 THEN RAISE EXCEPTION 'A reason is required' USING ERRCODE = '22023'; END IF;
  SELECT id, status, archive_status INTO su FROM public.service_users WHERE id = p_su_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service user not found' USING ERRCODE = 'P0002'; END IF;
  IF su.archive_status IN ('Pending approval', 'Restoration pending') THEN
    RAISE EXCEPTION 'A request is already pending for this service user' USING ERRCODE = '23505';
  END IF;
  IF p_type = 'Archive' AND su.archive_status <> 'Active' THEN RAISE EXCEPTION 'Service user is already archived' USING ERRCODE = '23505'; END IF;
  IF p_type = 'Restore' AND su.archive_status <> 'Archived' THEN RAISE EXCEPTION 'Only an archived service user can be restored' USING ERRCODE = '23505'; END IF;

  INSERT INTO public.su_archive_requests (id, su_id, request_type, status, reason, requested_by_id, requested_by, prior_su_status)
  VALUES ('sar-' || gen_random_uuid()::text, p_su_id, p_type, 'Pending', btrim(p_reason), p_user_id, p_user_name, su.status)
  RETURNING * INTO req;

  PERFORM set_config('app.su_archive_workflow', 'on', true);
  UPDATE public.service_users
     SET archive_status = CASE WHEN p_type = 'Archive' THEN 'Pending approval' ELSE 'Restoration pending' END
   WHERE id = p_su_id;
  PERFORM set_config('app.su_archive_workflow', 'off', true);
  RETURN req;
END; $$ LANGUAGE plpgsql;

-- Approve, reject or cancel a pending request (atomic; the request row is locked)
CREATE OR REPLACE FUNCTION public.decide_su_archive_request(p_request_id TEXT, p_decision TEXT, p_decision_reason TEXT, p_user_id TEXT, p_user_name TEXT)
RETURNS public.su_archive_requests AS $$
DECLARE
  req public.su_archive_requests;
  su RECORD;
BEGIN
  IF p_decision NOT IN ('Approved', 'Rejected', 'Cancelled') THEN RAISE EXCEPTION 'Invalid decision' USING ERRCODE = '22023'; END IF;
  SELECT * INTO req FROM public.su_archive_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002'; END IF;
  IF req.status <> 'Pending' THEN RAISE EXCEPTION 'This request has already been decided' USING ERRCODE = '23505'; END IF;
  IF p_decision IN ('Approved', 'Rejected') AND req.requested_by_id = p_user_id THEN
    RAISE EXCEPTION 'You cannot approve or reject your own request' USING ERRCODE = '42501';
  END IF;
  IF p_decision = 'Cancelled' AND req.requested_by_id <> p_user_id THEN
    RAISE EXCEPTION 'Only the requester can cancel a request' USING ERRCODE = '42501';
  END IF;
  IF p_decision = 'Rejected' AND (p_decision_reason IS NULL OR length(btrim(p_decision_reason)) < 3) THEN
    RAISE EXCEPTION 'A reason is required to reject a request' USING ERRCODE = '22023';
  END IF;

  SELECT id, status, archive_status, archived_pre_status INTO su FROM public.service_users WHERE id = req.su_id FOR UPDATE;
  UPDATE public.su_archive_requests
     SET status = p_decision, decided_by_id = p_user_id, decided_by = p_user_name, decided_at = NOW(),
         decision_reason = NULLIF(btrim(COALESCE(p_decision_reason, '')), '')
   WHERE id = p_request_id RETURNING * INTO req;

  PERFORM set_config('app.su_archive_workflow', 'on', true);
  IF p_decision = 'Approved' AND req.request_type = 'Archive' THEN
    UPDATE public.service_users SET archived_pre_status = status, status = 'Archived', archive_status = 'Archived', archived_at = NOW() WHERE id = req.su_id;
  ELSIF p_decision = 'Approved' THEN
    UPDATE public.service_users
       SET status = COALESCE(NULLIF(su.archived_pre_status, 'Archived'), 'Active'), archive_status = 'Active', archived_at = NULL, archived_pre_status = NULL
     WHERE id = req.su_id;
  ELSE
    UPDATE public.service_users SET archive_status = CASE WHEN req.request_type = 'Archive' THEN 'Active' ELSE 'Archived' END WHERE id = req.su_id;
  END IF;
  PERFORM set_config('app.su_archive_workflow', 'off', true);
  RETURN req;
END; $$ LANGUAGE plpgsql;

REVOKE ALL ON FUNCTION public.request_su_archive(TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_su_archive(TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;

-- ---------------------------------------------------------------------
-- updated_at triggers, RLS, and server-only access
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY['su_hc2_details', 'oyster_cards', 'oyster_card_events', 'su_meal_records', 'su_meal_record_history',
                         'su_education_details', 'family_groups', 'family_members', 'su_archive_requests'];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF t NOT IN ('oyster_card_events', 'su_meal_record_history') THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_updated_at', t);
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column()', 'trg_' || t || '_updated_at', t);
    END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Private bucket for HC2 documents: not public, and no storage policies, so only the server (signed URLs) can reach it
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('su-health-documents', 'su-health-documents', false)
    ON CONFLICT (id) DO UPDATE SET public = false;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- (same as db/migrations/022_transport_funding_workflow.sql)
-- =====================================================================
-- =====================================================================
-- 022: Transport funding requests - six-stage workflow, enforced in the database
--
--   1 Draft -> 2 Submitted -> 3 Under Review -> 4 Decision (Approved / Rejected / Clarification Required)
--     -> 5 Issued -> 6 Completed          (Cancelled is an exit; Rejected and Completed are final)
--
--  * Status and every decision/issue/completion column can change only through transition_transport_funding():
--    a trigger refuses any other change, including calls straight to the generic API.
--  * The function checks the role, the move, required fields, and that nobody decides their own request.
--  * Every status change is written to transport_funding_status_history by the function (append-only).
--  * Once a request leaves Draft / Clarification Required its content is locked; only attachments and notes JSON can change.
--  * Only Draft or Cancelled requests can be deleted.
--  * Additive and safe to re-run. Existing rows are left as they are (the status check is NOT VALID, so old values do not block it).
--
-- Rollback (only if nothing has been recorded yet):
--   DROP FUNCTION IF EXISTS public.transition_transport_funding(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,JSONB);
--   DROP TRIGGER IF EXISTS trg_transport_funding_guard ON public.transport_funding_requests;
--   DROP TRIGGER IF EXISTS trg_transport_funding_delete_guard ON public.transport_funding_requests;
--   DROP TABLE IF EXISTS public.transport_funding_status_history;
-- =====================================================================

ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS requested_by_id TEXT;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS requested_by TEXT;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS issued_by TEXT;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS completion_notes TEXT;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transport_funding_status_check') THEN
    ALTER TABLE public.transport_funding_requests ADD CONSTRAINT transport_funding_status_check
      CHECK (status IN ('Draft', 'Submitted', 'Under Review', 'Clarification Required', 'Approved', 'Rejected', 'Issued', 'Completed', 'Cancelled')) NOT VALID;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.transport_funding_status_history (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES public.transport_funding_requests(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  changed_by_id TEXT,
  changed_by TEXT,
  changed_role TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tf_history_request ON public.transport_funding_status_history(request_id, changed_at);

-- Columns that only the workflow may change; the rest of the request is editable only while it is a draft or awaiting clarification
CREATE OR REPLACE FUNCTION public.transport_funding_guard() RETURNS TRIGGER AS $$
DECLARE
  in_workflow BOOLEAN := COALESCE(current_setting('app.funding_workflow', true), '') = 'on';
  open_keys TEXT[] := ARRAY['updated_at', 'attachments', 'attachment_url', 'file_url', 'data'];
  locked_keys TEXT[] := ARRAY['status', 'ho_initials', 'decision', 'rejection_reason', 'approved_transport_method', 'payment_amount', 'journey_urn',
    'approved_by', 'approval_date', 'internal_comments', 'requested_by_id', 'requested_by', 'submitted_at', 'reviewed_by', 'reviewed_at',
    'issued_by', 'issued_at', 'completed_at', 'completion_notes'];
  new_j JSONB; old_j JSONB;
  locked_new JSONB; locked_old JSONB; content_new JSONB; content_old JSONB;
BEGIN
  IF in_workflow THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('Draft', 'Submitted') THEN
      RAISE EXCEPTION 'A funding request can only be created as a draft or submitted' USING ERRCODE = '42501';
    END IF;
    IF NEW.decision IS NOT NULL OR NEW.approved_by IS NOT NULL OR NEW.journey_urn IS NOT NULL OR NEW.payment_amount IS NOT NULL
       OR NEW.rejection_reason IS NOT NULL OR NEW.approved_transport_method IS NOT NULL OR NEW.ho_initials IS NOT NULL
       OR NEW.internal_comments IS NOT NULL OR NEW.issued_at IS NOT NULL OR NEW.completed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Decision details can only be set through the approval workflow' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  new_j := to_jsonb(NEW); old_j := to_jsonb(OLD);
  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO locked_new FROM jsonb_each(new_j) e(k, v) WHERE k = ANY(locked_keys);
  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO locked_old FROM jsonb_each(old_j) e(k, v) WHERE k = ANY(locked_keys);
  IF locked_new IS DISTINCT FROM locked_old THEN
    RAISE EXCEPTION 'Status and decision details can only be changed through the approval workflow' USING ERRCODE = '42501';
  END IF;

  IF OLD.status NOT IN ('Draft', 'Clarification Required') THEN
    SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO content_new FROM jsonb_each(new_j) e(k, v) WHERE k <> ALL(locked_keys) AND k <> ALL(open_keys);
    SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO content_old FROM jsonb_each(old_j) e(k, v) WHERE k <> ALL(locked_keys) AND k <> ALL(open_keys);
    IF content_new IS DISTINCT FROM content_old THEN
      RAISE EXCEPTION 'This request can no longer be edited (status: %)', OLD.status USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_transport_funding_guard ON public.transport_funding_requests;
CREATE TRIGGER trg_transport_funding_guard BEFORE INSERT OR UPDATE ON public.transport_funding_requests
  FOR EACH ROW EXECUTE PROCEDURE public.transport_funding_guard();

-- First history row when a request is created
CREATE OR REPLACE FUNCTION public.transport_funding_created_history() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.transport_funding_status_history (id, request_id, from_status, to_status, note, changed_by_id, changed_by)
  VALUES ('tfh-' || gen_random_uuid()::text, NEW.id, NULL, NEW.status, 'Request created', NEW.requested_by_id, NEW.requested_by);
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_transport_funding_created_history ON public.transport_funding_requests;
CREATE TRIGGER trg_transport_funding_created_history AFTER INSERT ON public.transport_funding_requests
  FOR EACH ROW EXECUTE PROCEDURE public.transport_funding_created_history();

CREATE OR REPLACE FUNCTION public.transport_funding_delete_guard() RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status NOT IN ('Draft', 'Cancelled') THEN
    RAISE EXCEPTION 'Only a draft or cancelled request can be deleted' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_transport_funding_delete_guard ON public.transport_funding_requests;
CREATE TRIGGER trg_transport_funding_delete_guard BEFORE DELETE ON public.transport_funding_requests
  FOR EACH ROW EXECUTE PROCEDURE public.transport_funding_delete_guard();

-- The single way to move a request between stages. p_fields: approvedTransportMethod, paymentAmount, journeyUrn, completionNotes.
CREATE OR REPLACE FUNCTION public.transition_transport_funding(p_id TEXT, p_to TEXT, p_note TEXT, p_user_id TEXT, p_user_name TEXT, p_role TEXT, p_fields JSONB)
RETURNS public.transport_funding_requests AS $$
DECLARE
  r public.transport_funding_requests;
  deciders TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager'];
  reviewers TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager'];
  site_roles TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager', 'Staff'];
  note TEXT := NULLIF(btrim(COALESCE(p_note, '')), '');
  f JSONB := COALESCE(p_fields, '{}'::jsonb);
  allowed BOOLEAN := FALSE;
  by_requester BOOLEAN;
  old_status TEXT;
BEGIN
  SELECT * INTO r FROM public.transport_funding_requests WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found' USING ERRCODE = 'P0002'; END IF;
  old_status := r.status;
  by_requester := r.requested_by_id IS NOT NULL AND r.requested_by_id = p_user_id;

  -- the move itself, and who may make it
  IF r.status = 'Draft' AND p_to = 'Submitted' THEN allowed := p_role = ANY(site_roles);
  ELSIF r.status = 'Clarification Required' AND p_to = 'Submitted' THEN allowed := p_role = ANY(site_roles);
  ELSIF r.status = 'Submitted' AND p_to = 'Under Review' THEN allowed := p_role = ANY(reviewers);
  ELSIF r.status = 'Under Review' AND p_to IN ('Approved', 'Rejected', 'Clarification Required') THEN
    allowed := p_role = ANY(deciders);
    IF allowed AND by_requester THEN RAISE EXCEPTION 'You cannot decide a request you raised yourself' USING ERRCODE = '42501'; END IF;
  ELSIF r.status = 'Approved' AND p_to = 'Issued' THEN allowed := p_role = ANY(site_roles);
  ELSIF r.status = 'Issued' AND p_to = 'Completed' THEN allowed := p_role = ANY(site_roles);
  ELSIF r.status IN ('Draft', 'Submitted', 'Clarification Required') AND p_to = 'Cancelled' THEN allowed := by_requester OR p_role = ANY(deciders);
  ELSIF r.status IN ('Approved', 'Issued') AND p_to = 'Cancelled' THEN allowed := p_role = ANY(deciders);
  ELSE
    RAISE EXCEPTION 'A % request cannot move to %', r.status, p_to USING ERRCODE = '23505';
  END IF;
  IF NOT allowed THEN RAISE EXCEPTION 'Your role cannot make this change' USING ERRCODE = '42501'; END IF;

  -- required details
  IF p_to IN ('Rejected', 'Clarification Required') AND (note IS NULL OR length(note) < 3) THEN RAISE EXCEPTION 'A reason is required' USING ERRCODE = '22023'; END IF;
  IF r.status IN ('Approved', 'Issued') AND p_to = 'Cancelled' AND (note IS NULL OR length(note) < 3) THEN RAISE EXCEPTION 'A reason is required' USING ERRCODE = '22023'; END IF;
  IF p_to = 'Approved' THEN
    IF NULLIF(btrim(COALESCE(f ->> 'approvedTransportMethod', '')), '') IS NULL THEN RAISE EXCEPTION 'The approved transport method is required' USING ERRCODE = '22023'; END IF;
    IF NOT (COALESCE(f ->> 'paymentAmount', '') ~ '^[0-9]+(\.[0-9]{1,2})?$') THEN RAISE EXCEPTION 'The approved amount must be a number of zero or more' USING ERRCODE = '22023'; END IF;
  END IF;
  IF p_to = 'Issued' AND NULLIF(btrim(COALESCE(f ->> 'journeyUrn', '')), '') IS NULL THEN RAISE EXCEPTION 'The travelcard or journey reference is required' USING ERRCODE = '22023'; END IF;

  PERFORM set_config('app.funding_workflow', 'on', true);
  UPDATE public.transport_funding_requests SET
    status = p_to,
    submitted_at = CASE WHEN p_to = 'Submitted' THEN NOW() ELSE submitted_at END,
    reviewed_by = CASE WHEN p_to = 'Under Review' THEN p_user_name ELSE reviewed_by END,
    reviewed_at = CASE WHEN p_to = 'Under Review' THEN NOW() ELSE reviewed_at END,
    decision = CASE WHEN p_to IN ('Approved', 'Rejected', 'Clarification Required') THEN p_to ELSE decision END,
    approved_by = CASE WHEN p_to = 'Approved' THEN p_user_name ELSE approved_by END,
    approval_date = CASE WHEN p_to IN ('Approved', 'Rejected') THEN NOW() ELSE approval_date END,
    approved_transport_method = CASE WHEN p_to = 'Approved' THEN btrim(f ->> 'approvedTransportMethod') ELSE approved_transport_method END,
    payment_amount = CASE WHEN p_to = 'Approved' THEN (f ->> 'paymentAmount')::numeric ELSE payment_amount END,
    rejection_reason = CASE WHEN p_to IN ('Rejected', 'Clarification Required') THEN note ELSE rejection_reason END,
    journey_urn = CASE WHEN p_to = 'Issued' THEN btrim(f ->> 'journeyUrn') ELSE journey_urn END,
    issued_by = CASE WHEN p_to = 'Issued' THEN p_user_name ELSE issued_by END,
    issued_at = CASE WHEN p_to = 'Issued' THEN NOW() ELSE issued_at END,
    completed_at = CASE WHEN p_to = 'Completed' THEN NOW() ELSE completed_at END,
    completion_notes = CASE WHEN p_to = 'Completed' THEN NULLIF(btrim(COALESCE(f ->> 'completionNotes', '')), '') ELSE completion_notes END
  WHERE id = p_id RETURNING * INTO r;
  PERFORM set_config('app.funding_workflow', 'off', true);

  INSERT INTO public.transport_funding_status_history (id, request_id, from_status, to_status, note, changed_by_id, changed_by, changed_role)
  VALUES ('tfh-' || gen_random_uuid()::text, p_id, old_status, p_to, note, p_user_id, p_user_name, p_role);
  RETURN r;
END; $$ LANGUAGE plpgsql;

REVOKE ALL ON FUNCTION public.transition_transport_funding(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_transport_funding(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,JSONB) TO service_role;

ALTER TABLE public.transport_funding_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transport_funding_status_history FROM anon, authenticated;
GRANT ALL ON public.transport_funding_status_history TO service_role;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- (same as db/migrations/023_oyster_card_inventory.sql)
-- =====================================================================
-- =====================================================================
-- 023: Oyster cards as property inventory, with issue / return transactions
--
--  * oyster_cards now describes a physical card held by a PROPERTY (site_name), with a card reference, a recorded balance
--    and a status: Available, Issued, Lost, Damaged or Deactivated. su_id is the current holder and is set only while issued.
--  * oyster_card_transactions is one row per loan: card, SU, property, linked funding request, balance at handover,
--    return date, balance at return, condition. It is the single record the SU profile and the Funding page read from,
--    so a loan is never counted twice. The card reference is copied onto the row so history survives later edits.
--  * oyster_card_events (existing) becomes the card's history of registrations, balance changes, issues, returns and status changes.
--  * Issuing and returning happen only through issue_oyster_card() / return_oyster_card(): one transaction that locks the card,
--    checks it is available at the right property, writes the loan, the history and (when linked) moves the funding request on.
--    A trigger refuses any other change to status, holder or issue details.
--  * Balances are manual records. A balance difference is not treated as spending: the loan is flagged balance_adjusted if the
--    balance was changed while the card was out, and the app only shows an "amount used" when the figures are reliable.
--  * Additive. Existing rows are kept; new rules are NOT VALID so old data cannot block the migration. Safe to re-run.
--
-- Rollback (only if nothing has been recorded yet):
--   DROP FUNCTION IF EXISTS public.issue_oyster_card(TEXT,TEXT,TEXT,NUMERIC,DATE,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.return_oyster_card(TEXT,NUMERIC,TEXT,TEXT,DATE,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.set_oyster_balance(TEXT,NUMERIC,TEXT,TEXT,TEXT);
--   DROP TABLE IF EXISTS public.oyster_card_transactions;
--   ALTER TABLE public.transport_funding_requests DROP COLUMN IF EXISTS oyster_card_id;
-- =====================================================================

-- ---------------------------------------------------------------------
-- Cards belong to a property, not to a person
-- ---------------------------------------------------------------------
ALTER TABLE public.oyster_cards ALTER COLUMN su_id DROP NOT NULL;
ALTER TABLE public.oyster_cards ALTER COLUMN issued_date DROP NOT NULL;
ALTER TABLE public.oyster_cards ALTER COLUMN issued_by DROP NOT NULL;
ALTER TABLE public.oyster_cards ALTER COLUMN status SET DEFAULT 'Available';
ALTER TABLE public.oyster_cards ADD COLUMN IF NOT EXISTS site_name TEXT;
ALTER TABLE public.oyster_cards ADD COLUMN IF NOT EXISTS current_balance NUMERIC(8,2);
ALTER TABLE public.oyster_cards ADD COLUMN IF NOT EXISTS balance_updated_at TIMESTAMPTZ;
ALTER TABLE public.oyster_cards ADD COLUMN IF NOT EXISTS balance_updated_by TEXT;

-- Cards recorded under the first design keep their balance and take their holder's property
UPDATE public.oyster_cards c
   SET current_balance = COALESCE(c.current_balance, c.recorded_balance),
       site_name = COALESCE(c.site_name, s.name)
  FROM public.service_users u
  JOIN public.sites s ON s.id = u.site_id
 WHERE c.su_id = u.id AND (c.site_name IS NULL OR c.current_balance IS NULL);

ALTER TABLE public.oyster_cards DROP CONSTRAINT IF EXISTS oyster_status;
ALTER TABLE public.oyster_cards DROP CONSTRAINT IF EXISTS oyster_status_v2;
ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_status_v2
  CHECK (status IN ('Available', 'Issued', 'Lost', 'Damaged', 'Deactivated', 'Active', 'Replaced', 'Returned')) NOT VALID;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oyster_property_required') THEN
    ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_property_required CHECK (site_name IS NOT NULL AND btrim(site_name) <> '') NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oyster_issued_has_holder') THEN
    ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_issued_has_holder CHECK (status <> 'Issued' OR su_id IS NOT NULL) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oyster_available_no_holder') THEN
    ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_available_no_holder CHECK (status <> 'Available' OR su_id IS NULL) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oyster_balance_recorded') THEN
    ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_balance_recorded CHECK (status NOT IN ('Available', 'Issued') OR current_balance IS NOT NULL) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oyster_current_balance_nonneg') THEN
    ALTER TABLE public.oyster_cards ADD CONSTRAINT oyster_current_balance_nonneg CHECK (current_balance IS NULL OR current_balance >= 0) NOT VALID;
  END IF;
END $$;

-- A physical card exists once; only a deactivated card frees its reference
DROP INDEX IF EXISTS public.uq_oyster_live_card_ref;
CREATE UNIQUE INDEX IF NOT EXISTS uq_oyster_card_ref ON public.oyster_cards(lower(btrim(card_ref))) WHERE status <> 'Deactivated';
CREATE INDEX IF NOT EXISTS idx_oyster_cards_site ON public.oyster_cards(site_name, status);

-- ---------------------------------------------------------------------
-- History
-- ---------------------------------------------------------------------
ALTER TABLE public.oyster_card_events ALTER COLUMN su_id DROP NOT NULL;
ALTER TABLE public.oyster_card_events ADD COLUMN IF NOT EXISTS balance NUMERIC(8,2);
ALTER TABLE public.oyster_card_events ADD COLUMN IF NOT EXISTS previous_balance NUMERIC(8,2);
ALTER TABLE public.oyster_card_events ADD COLUMN IF NOT EXISTS transaction_id TEXT;

-- ---------------------------------------------------------------------
-- Loans: one row per issue, closed by the return. The only place issue/return facts live.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.oyster_card_transactions (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES public.oyster_cards(id) ON DELETE RESTRICT,
  card_ref TEXT NOT NULL,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  site_name TEXT NOT NULL,
  funding_request_id TEXT REFERENCES public.transport_funding_requests(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Issued',
  issued_date DATE NOT NULL,
  issued_by TEXT NOT NULL,
  issued_by_id TEXT,
  balance_at_issue NUMERIC(8,2) NOT NULL,
  returned_date DATE,
  returned_by TEXT,
  balance_at_return NUMERIC(8,2),
  return_condition TEXT,
  return_notes TEXT,
  balance_adjusted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT oyster_txn_status CHECK (status IN ('Issued', 'Returned', 'Lost')),
  CONSTRAINT oyster_txn_issue_balance CHECK (balance_at_issue >= 0),
  CONSTRAINT oyster_txn_return_balance CHECK (balance_at_return IS NULL OR balance_at_return >= 0),
  CONSTRAINT oyster_txn_condition CHECK (return_condition IS NULL OR return_condition IN ('Good', 'Damaged', 'Lost')),
  CONSTRAINT oyster_txn_return_dates CHECK (returned_date IS NULL OR returned_date >= issued_date),
  CONSTRAINT oyster_txn_returned_complete CHECK (status <> 'Returned' OR (returned_date IS NOT NULL AND balance_at_return IS NOT NULL AND return_condition IN ('Good', 'Damaged')))
);
CREATE INDEX IF NOT EXISTS idx_oyster_txn_su ON public.oyster_card_transactions(su_id, issued_date DESC);
CREATE INDEX IF NOT EXISTS idx_oyster_txn_site ON public.oyster_card_transactions(site_name, issued_date DESC);
CREATE INDEX IF NOT EXISTS idx_oyster_txn_card ON public.oyster_card_transactions(card_id, issued_date DESC);
-- A card can be out with only one person at a time
CREATE UNIQUE INDEX IF NOT EXISTS uq_oyster_txn_one_open_per_card ON public.oyster_card_transactions(card_id) WHERE status = 'Issued';
-- One loan per funding request, so the request is never recorded twice
CREATE UNIQUE INDEX IF NOT EXISTS uq_oyster_txn_one_per_request ON public.oyster_card_transactions(funding_request_id)
  WHERE funding_request_id IS NOT NULL AND status IN ('Issued', 'Returned');

-- The card the site chose on the request form (a choice, not a booking: the card is only held when it is issued)
ALTER TABLE public.transport_funding_requests ADD COLUMN IF NOT EXISTS oyster_card_id TEXT REFERENCES public.oyster_cards(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- Guard: status, holder and issue details change only through the issue / return functions
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.oyster_cards_guard() RETURNS TRIGGER AS $$
DECLARE
  in_workflow BOOLEAN := COALESCE(current_setting('app.oyster_workflow', true), '') = 'on';
BEGIN
  IF in_workflow THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'Available' OR NEW.su_id IS NOT NULL OR NEW.issued_date IS NOT NULL THEN
      RAISE EXCEPTION 'New cards are registered as available; issue them to a Service User from the Oyster Cards page' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND (NEW.status = 'Issued' OR OLD.status = 'Issued') THEN
    RAISE EXCEPTION 'A card is issued or returned only through the issue and return actions' USING ERRCODE = '42501';
  END IF;
  IF NEW.su_id IS DISTINCT FROM OLD.su_id OR NEW.issued_date IS DISTINCT FROM OLD.issued_date OR NEW.issued_by IS DISTINCT FROM OLD.issued_by THEN
    RAISE EXCEPTION 'The holder of a card changes only through the issue and return actions' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'Issued' AND (NEW.site_name IS DISTINCT FROM OLD.site_name OR NEW.card_ref IS DISTINCT FROM OLD.card_ref) THEN
    RAISE EXCEPTION 'A card that is out on loan cannot change property or reference' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_oyster_cards_guard ON public.oyster_cards;
CREATE TRIGGER trg_oyster_cards_guard BEFORE INSERT OR UPDATE ON public.oyster_cards
  FOR EACH ROW EXECUTE PROCEDURE public.oyster_cards_guard();

-- Loans are never edited or removed except by the return function
CREATE OR REPLACE FUNCTION public.oyster_txn_guard() RETURNS TRIGGER AS $$
BEGIN
  IF COALESCE(current_setting('app.oyster_workflow', true), '') = 'on' THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Oyster card history cannot be deleted' USING ERRCODE = '42501'; END IF;
  IF TG_OP = 'INSERT' THEN RAISE EXCEPTION 'Cards are issued only through the issue action' USING ERRCODE = '42501'; END IF;
  RAISE EXCEPTION 'Oyster card loans change only through the return action' USING ERRCODE = '42501';
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_oyster_txn_guard ON public.oyster_card_transactions;
CREATE TRIGGER trg_oyster_txn_guard BEFORE INSERT OR UPDATE OR DELETE ON public.oyster_card_transactions
  FOR EACH ROW EXECUTE PROCEDURE public.oyster_txn_guard();

-- ---------------------------------------------------------------------
-- History rows are written by the database itself
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.oyster_card_event_trigger() RETURNS TRIGGER AS $$
DECLARE
  ev TEXT := NULLIF(current_setting('app.oyster_event', true), '');
  txn TEXT := NULLIF(current_setting('app.oyster_txn', true), '');
  note TEXT := NULLIF(current_setting('app.oyster_note', true), '');
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.oyster_card_events (id, card_id, su_id, event_type, to_status, balance, details, changed_by)
    VALUES ('oce-' || gen_random_uuid()::text, NEW.id, NEW.su_id, 'Registered', NEW.status, NEW.current_balance, NEW.notes, COALESCE(NEW.updated_by, NEW.created_by));
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.current_balance IS DISTINCT FROM OLD.current_balance THEN
    INSERT INTO public.oyster_card_events (id, card_id, su_id, event_type, from_status, to_status, balance, previous_balance, transaction_id, details, changed_by)
    VALUES ('oce-' || gen_random_uuid()::text, NEW.id, COALESCE(NEW.su_id, OLD.su_id),
            COALESCE(ev, CASE WHEN NEW.status IS DISTINCT FROM OLD.status THEN 'Status changed' ELSE 'Balance updated' END),
            OLD.status, NEW.status, NEW.current_balance, OLD.current_balance, txn, note, NEW.updated_by);
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_oyster_cards_events ON public.oyster_cards;
CREATE TRIGGER trg_oyster_cards_events AFTER INSERT OR UPDATE ON public.oyster_cards FOR EACH ROW EXECUTE PROCEDURE public.oyster_card_event_trigger();

-- ---------------------------------------------------------------------
-- Issue a card to a Service User (one transaction)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_oyster_card(p_card_id TEXT, p_su_id TEXT, p_funding_request_id TEXT, p_balance NUMERIC, p_issued_date DATE, p_user_id TEXT, p_user_name TEXT, p_role TEXT)
RETURNS public.oyster_card_transactions AS $$
DECLARE
  site_roles TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager', 'Staff'];
  c public.oyster_cards;
  su RECORD;
  req RECORD;
  txn public.oyster_card_transactions;
  issue_day DATE := COALESCE(p_issued_date, CURRENT_DATE);
  txn_id TEXT := 'otx-' || gen_random_uuid()::text;
BEGIN
  IF NOT (p_role = ANY(site_roles)) THEN RAISE EXCEPTION 'Your role cannot issue Oyster cards' USING ERRCODE = '42501'; END IF;
  IF p_balance IS NULL OR p_balance < 0 THEN RAISE EXCEPTION 'The balance at handover is required' USING ERRCODE = '22023'; END IF;
  IF issue_day > CURRENT_DATE THEN RAISE EXCEPTION 'The issue date cannot be in the future' USING ERRCODE = '22023'; END IF;

  SELECT * INTO c FROM public.oyster_cards WHERE id = p_card_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Card not found' USING ERRCODE = 'P0002'; END IF;
  IF c.status <> 'Available' THEN RAISE EXCEPTION 'This card is not available (it is %)', lower(c.status) USING ERRCODE = '23505'; END IF;

  SELECT id, status, archive_status INTO su FROM public.service_users WHERE id = p_su_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service user not found' USING ERRCODE = 'P0002'; END IF;
  IF su.archive_status <> 'Active' OR su.status IN ('Archived', 'Discharged') THEN RAISE EXCEPTION 'A card cannot be issued to an archived or discharged Service User' USING ERRCODE = '22023'; END IF;

  IF p_funding_request_id IS NOT NULL THEN
    SELECT id, site_name, status INTO req FROM public.transport_funding_requests WHERE id = p_funding_request_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found' USING ERRCODE = 'P0002'; END IF;
    IF lower(btrim(req.site_name)) <> lower(btrim(c.site_name)) THEN RAISE EXCEPTION 'The card belongs to a different property from the request' USING ERRCODE = '22023'; END IF;
    IF req.status <> 'Approved' THEN RAISE EXCEPTION 'The funding request must be approved before a card is issued (it is %)', lower(req.status) USING ERRCODE = '23505'; END IF;
  END IF;

  PERFORM set_config('app.oyster_workflow', 'on', true);
  INSERT INTO public.oyster_card_transactions (id, card_id, card_ref, su_id, site_name, funding_request_id, status, issued_date, issued_by, issued_by_id, balance_at_issue)
  VALUES (txn_id, c.id, c.card_ref, p_su_id, c.site_name, p_funding_request_id, 'Issued', issue_day, p_user_name, p_user_id, p_balance)
  RETURNING * INTO txn;

  PERFORM set_config('app.oyster_event', 'Issued', true);
  PERFORM set_config('app.oyster_txn', txn_id, true);
  PERFORM set_config('app.oyster_note', CASE WHEN c.current_balance IS DISTINCT FROM p_balance THEN 'Balance confirmed at handover' ELSE NULL END, true);
  UPDATE public.oyster_cards
     SET status = 'Issued', su_id = p_su_id, issued_date = issue_day, issued_by = p_user_name, current_balance = p_balance,
         balance_updated_at = NOW(), balance_updated_by = p_user_name, updated_by = p_user_name
   WHERE id = c.id;
  PERFORM set_config('app.oyster_workflow', 'off', true);
  PERFORM set_config('app.oyster_event', '', true);
  PERFORM set_config('app.oyster_txn', '', true);
  PERFORM set_config('app.oyster_note', '', true);

  -- The request moves to Issued in the same transaction; its journey reference is the card reference
  IF p_funding_request_id IS NOT NULL THEN
    PERFORM public.transition_transport_funding(p_funding_request_id, 'Issued', NULL, p_user_id, p_user_name, p_role, jsonb_build_object('journeyUrn', c.card_ref));
  END IF;
  RETURN txn;
END; $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Return (or write off) a card. A returned card always records its actual remaining balance.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.return_oyster_card(p_txn_id TEXT, p_balance_at_return NUMERIC, p_condition TEXT, p_notes TEXT, p_returned_date DATE, p_user_id TEXT, p_user_name TEXT, p_role TEXT)
RETURNS public.oyster_card_transactions AS $$
DECLARE
  site_roles TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager', 'Staff'];
  t public.oyster_card_transactions;
  c public.oyster_cards;
  note TEXT := NULLIF(btrim(COALESCE(p_notes, '')), '');
  return_day DATE := COALESCE(p_returned_date, CURRENT_DATE);
  new_card_status TEXT;
  req_status TEXT;
BEGIN
  IF NOT (p_role = ANY(site_roles)) THEN RAISE EXCEPTION 'Your role cannot return Oyster cards' USING ERRCODE = '42501'; END IF;
  IF p_condition NOT IN ('Good', 'Damaged', 'Lost') THEN RAISE EXCEPTION 'Choose the condition of the card' USING ERRCODE = '22023'; END IF;
  IF p_condition <> 'Lost' AND (p_balance_at_return IS NULL OR p_balance_at_return < 0) THEN RAISE EXCEPTION 'Enter the actual remaining balance on the card' USING ERRCODE = '22023'; END IF;
  IF p_condition <> 'Good' AND note IS NULL THEN RAISE EXCEPTION 'Add a note describing the damage or loss' USING ERRCODE = '22023'; END IF;
  IF return_day > CURRENT_DATE THEN RAISE EXCEPTION 'The return date cannot be in the future' USING ERRCODE = '22023'; END IF;

  SELECT * INTO t FROM public.oyster_card_transactions WHERE id = p_txn_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found' USING ERRCODE = 'P0002'; END IF;
  IF t.status <> 'Issued' THEN RAISE EXCEPTION 'This card has already been returned' USING ERRCODE = '23505'; END IF;
  IF return_day < t.issued_date THEN RAISE EXCEPTION 'The return date cannot be before the issue date' USING ERRCODE = '22023'; END IF;
  SELECT * INTO c FROM public.oyster_cards WHERE id = t.card_id FOR UPDATE;

  new_card_status := CASE p_condition WHEN 'Good' THEN 'Available' WHEN 'Damaged' THEN 'Damaged' ELSE 'Lost' END;

  PERFORM set_config('app.oyster_workflow', 'on', true);
  UPDATE public.oyster_card_transactions
     SET status = CASE WHEN p_condition = 'Lost' THEN 'Lost' ELSE 'Returned' END,
         returned_date = return_day, returned_by = p_user_name,
         balance_at_return = CASE WHEN p_condition = 'Lost' THEN NULL ELSE p_balance_at_return END,
         return_condition = p_condition, return_notes = note
   WHERE id = p_txn_id RETURNING * INTO t;

  PERFORM set_config('app.oyster_event', CASE WHEN p_condition = 'Lost' THEN 'Lost' ELSE 'Returned' END, true);
  PERFORM set_config('app.oyster_txn', p_txn_id, true);
  PERFORM set_config('app.oyster_note', COALESCE(note, ''), true);
  UPDATE public.oyster_cards
     SET status = new_card_status, su_id = NULL, issued_date = NULL, issued_by = NULL,
         current_balance = CASE WHEN p_condition = 'Lost' THEN current_balance ELSE p_balance_at_return END,
         balance_updated_at = CASE WHEN p_condition = 'Lost' THEN balance_updated_at ELSE NOW() END,
         balance_updated_by = CASE WHEN p_condition = 'Lost' THEN balance_updated_by ELSE p_user_name END,
         updated_by = p_user_name
   WHERE id = t.card_id;
  PERFORM set_config('app.oyster_workflow', 'off', true);
  PERFORM set_config('app.oyster_event', '', true);
  PERFORM set_config('app.oyster_txn', '', true);
  PERFORM set_config('app.oyster_note', '', true);

  -- A returned card completes its funding request; a lost one leaves the request open for follow-up
  IF t.funding_request_id IS NOT NULL AND p_condition <> 'Lost' THEN
    SELECT status INTO req_status FROM public.transport_funding_requests WHERE id = t.funding_request_id;
    IF req_status = 'Issued' THEN
      PERFORM public.transition_transport_funding(t.funding_request_id, 'Completed', NULL, p_user_id, p_user_name, p_role,
        jsonb_build_object('completionNotes', 'Oyster card ' || t.card_ref || ' returned with a recorded balance of ' || p_balance_at_return::text));
    END IF;
  END IF;
  RETURN t;
END; $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Update a recorded balance (top-up or correction). A change while the card is out is flagged on the loan.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_oyster_balance(p_card_id TEXT, p_balance NUMERIC, p_note TEXT, p_user_name TEXT, p_role TEXT)
RETURNS public.oyster_cards AS $$
DECLARE
  site_roles TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager', 'Staff'];
  c public.oyster_cards;
BEGIN
  IF NOT (p_role = ANY(site_roles)) THEN RAISE EXCEPTION 'Your role cannot update card balances' USING ERRCODE = '42501'; END IF;
  IF p_balance IS NULL OR p_balance < 0 THEN RAISE EXCEPTION 'The balance must be zero or more' USING ERRCODE = '22023'; END IF;
  SELECT * INTO c FROM public.oyster_cards WHERE id = p_card_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Card not found' USING ERRCODE = 'P0002'; END IF;
  IF c.status = 'Deactivated' THEN RAISE EXCEPTION 'A deactivated card cannot be updated' USING ERRCODE = '23505'; END IF;
  IF c.status = 'Issued' AND NULLIF(btrim(COALESCE(p_note, '')), '') IS NULL THEN RAISE EXCEPTION 'Say why the balance changed while the card is out (for example a top-up)' USING ERRCODE = '22023'; END IF;

  PERFORM set_config('app.oyster_event', 'Balance updated', true);
  PERFORM set_config('app.oyster_note', COALESCE(NULLIF(btrim(p_note), ''), ''), true);
  UPDATE public.oyster_cards SET current_balance = p_balance, balance_updated_at = NOW(), balance_updated_by = p_user_name, updated_by = p_user_name
   WHERE id = p_card_id RETURNING * INTO c;
  PERFORM set_config('app.oyster_event', '', true);
  PERFORM set_config('app.oyster_note', '', true);

  IF c.status = 'Issued' THEN
    PERFORM set_config('app.oyster_workflow', 'on', true);
    UPDATE public.oyster_card_transactions SET balance_adjusted = TRUE WHERE card_id = p_card_id AND status = 'Issued';
    PERFORM set_config('app.oyster_workflow', 'off', true);
  END IF;
  RETURN c;
END; $$ LANGUAGE plpgsql;

REVOKE ALL ON FUNCTION public.issue_oyster_card(TEXT,TEXT,TEXT,NUMERIC,DATE,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.return_oyster_card(TEXT,NUMERIC,TEXT,TEXT,DATE,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_oyster_balance(TEXT,NUMERIC,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_oyster_card(TEXT,TEXT,TEXT,NUMERIC,DATE,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.return_oyster_card(TEXT,NUMERIC,TEXT,TEXT,DATE,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_oyster_balance(TEXT,NUMERIC,TEXT,TEXT,TEXT) TO service_role;

-- ---------------------------------------------------------------------
-- updated_at, RLS and server-only access for the new table
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_oyster_card_transactions_updated_at ON public.oyster_card_transactions;
CREATE TRIGGER trg_oyster_card_transactions_updated_at BEFORE UPDATE ON public.oyster_card_transactions FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();
ALTER TABLE public.oyster_card_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.oyster_card_transactions FROM anon, authenticated;
GRANT ALL ON public.oyster_card_transactions TO service_role;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- (same as db/migrations/024_shared_household.sql)
-- =====================================================================
-- =====================================================================
-- 024: Shared household, managed from any member's profile
--
--  * The household IS the family group from migration 021 (family_groups + family_members): one record that every linked
--    Service User points at, so what is added or removed from one profile shows on all of them. Nothing new is stored.
--  * add_household_member() links an existing Service User to the household of another. If the first person has no household
--    yet it is created in the same transaction, with both people in it. People already in a different household are refused.
--  * remove_household_member() ends one person's membership (the row is kept as history; the Service User is untouched).
--    A household left with one person is closed.
--  * set_household_relationship() changes how a member is described (father, mother, son...).
--  * All three lock the household / people involved, so two staff changing the same household at once cannot leave it inconsistent.
--  * Additive and safe to re-run.
--
-- Rollback:
--   DROP FUNCTION IF EXISTS public.add_household_member(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.remove_household_member(TEXT,TEXT,TEXT,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.set_household_relationship(TEXT,TEXT,TEXT,TEXT,TEXT);
-- =====================================================================

CREATE OR REPLACE FUNCTION public.add_household_member(p_anchor_su TEXT, p_member_su TEXT, p_relationship TEXT, p_anchor_relationship TEXT, p_user TEXT, p_role TEXT)
RETURNS public.family_members AS $$
DECLARE
  managers TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager'];
  n INTEGER;
  bad INTEGER;
  anchor_family TEXT;
  member_family TEXT;
  anchor_last TEXT;
  fam TEXT;
  row_out public.family_members;
BEGIN
  IF NOT (p_role = ANY(managers)) THEN RAISE EXCEPTION 'Your role cannot change a household' USING ERRCODE = '42501'; END IF;
  IF p_anchor_su IS NULL OR p_member_su IS NULL THEN RAISE EXCEPTION 'Choose the Service User to add' USING ERRCODE = '22023'; END IF;
  IF p_anchor_su = p_member_su THEN RAISE EXCEPTION 'A person cannot be linked to themselves' USING ERRCODE = '22023'; END IF;

  -- lock both people in a fixed order so two simultaneous changes cannot deadlock
  PERFORM 1 FROM public.service_users WHERE id IN (p_anchor_su, p_member_su) ORDER BY id FOR UPDATE;
  SELECT count(*) INTO n FROM public.service_users WHERE id IN (p_anchor_su, p_member_su);
  IF n <> 2 THEN RAISE EXCEPTION 'Service user not found' USING ERRCODE = 'P0002'; END IF;
  SELECT count(*) INTO bad FROM public.service_users WHERE id IN (p_anchor_su, p_member_su) AND (archive_status <> 'Active' OR status = 'Archived');
  IF bad > 0 THEN RAISE EXCEPTION 'Archived Service Users cannot be added to a household' USING ERRCODE = '22023'; END IF;

  SELECT family_id INTO anchor_family FROM public.family_members WHERE su_id = p_anchor_su AND status = 'Active';
  SELECT family_id INTO member_family FROM public.family_members WHERE su_id = p_member_su AND status = 'Active';

  IF member_family IS NOT NULL AND member_family IS NOT DISTINCT FROM anchor_family THEN
    RAISE EXCEPTION 'This person is already in this household' USING ERRCODE = '23505';
  END IF;
  IF member_family IS NOT NULL THEN
    RAISE EXCEPTION 'This person is already in another household. Remove them from it first.' USING ERRCODE = '23505';
  END IF;

  IF anchor_family IS NULL THEN
    SELECT last_name INTO anchor_last FROM public.service_users WHERE id = p_anchor_su;
    fam := 'fam-' || gen_random_uuid()::text;
    INSERT INTO public.family_groups (id, display_name, status, created_by, updated_by)
    VALUES (fam, COALESCE(NULLIF(btrim(anchor_last), ''), 'Household') || ' household', 'Active', p_user, p_user);
    INSERT INTO public.family_members (id, family_id, su_id, relationship, status, added_by, updated_by)
    VALUES ('fmem-' || gen_random_uuid()::text, fam, p_anchor_su, NULLIF(btrim(COALESCE(p_anchor_relationship, '')), ''), 'Active', p_user, p_user);
  ELSE
    fam := anchor_family;
    PERFORM 1 FROM public.family_groups WHERE id = fam FOR UPDATE;
  END IF;

  INSERT INTO public.family_members (id, family_id, su_id, relationship, status, added_by, updated_by)
  VALUES ('fmem-' || gen_random_uuid()::text, fam, p_member_su, NULLIF(btrim(COALESCE(p_relationship, '')), ''), 'Active', p_user, p_user)
  RETURNING * INTO row_out;
  RETURN row_out;
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.remove_household_member(p_family_id TEXT, p_su_id TEXT, p_reason TEXT, p_user TEXT, p_role TEXT)
RETURNS public.family_groups AS $$
DECLARE
  managers TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager'];
  fam public.family_groups;
  remaining INTEGER;
BEGIN
  IF NOT (p_role = ANY(managers)) THEN RAISE EXCEPTION 'Your role cannot change a household' USING ERRCODE = '42501'; END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) < 3 THEN RAISE EXCEPTION 'A reason is required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO fam FROM public.family_groups WHERE id = p_family_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Household not found' USING ERRCODE = 'P0002'; END IF;

  UPDATE public.family_members SET status = 'Removed', left_at = NOW(), removal_reason = btrim(p_reason), updated_by = p_user
   WHERE family_id = p_family_id AND su_id = p_su_id AND status = 'Active';
  IF NOT FOUND THEN RAISE EXCEPTION 'That person is not an active member of this household' USING ERRCODE = 'P0002'; END IF;

  SELECT count(*) INTO remaining FROM public.family_members WHERE family_id = p_family_id AND status = 'Active';
  IF remaining < 2 THEN
    UPDATE public.family_members SET status = 'Removed', left_at = NOW(), removal_reason = 'Household ended: only one member left', updated_by = p_user
     WHERE family_id = p_family_id AND status = 'Active';
    UPDATE public.family_groups SET status = 'Closed', updated_by = p_user WHERE id = p_family_id RETURNING * INTO fam;
  ELSE
    SELECT * INTO fam FROM public.family_groups WHERE id = p_family_id;
  END IF;
  RETURN fam;
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.set_household_relationship(p_family_id TEXT, p_su_id TEXT, p_relationship TEXT, p_user TEXT, p_role TEXT)
RETURNS public.family_members AS $$
DECLARE
  managers TEXT[] := ARRAY['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager'];
  row_out public.family_members;
BEGIN
  IF NOT (p_role = ANY(managers)) THEN RAISE EXCEPTION 'Your role cannot change a household' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.family_groups WHERE id = p_family_id FOR UPDATE;
  UPDATE public.family_members SET relationship = NULLIF(btrim(COALESCE(p_relationship, '')), ''), updated_by = p_user
   WHERE family_id = p_family_id AND su_id = p_su_id AND status = 'Active' RETURNING * INTO row_out;
  IF NOT FOUND THEN RAISE EXCEPTION 'That person is not an active member of this household' USING ERRCODE = 'P0002'; END IF;
  RETURN row_out;
END; $$ LANGUAGE plpgsql;

REVOKE ALL ON FUNCTION public.add_household_member(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.remove_household_member(TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_household_relationship(TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_household_member(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.remove_household_member(TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_household_relationship(TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';


-- ===== Migration 026: Page Access Management =====
-- =====================================================================
-- Migration 026: Page Access Management (per-user page / action permissions)
--
-- Model: a user with NO rows in user_page_permissions behaves exactly as before
-- (role rules only). A user WITH rows is restricted: a page that is absent is
-- denied and each action needs its flag. Overrides only restrict - they never
-- elevate a user above their role. Super Admin accounts are never restricted.
--
-- Enforcement layers:
--   1. Express /api/db/* and /api/page-access/* (server/pagePermissions.ts)
--   2. Postgres RLS (RESTRICTIVE policies, below) - covers browser -> Supabase
--      direct mode on static hosts (AWS Amplify) where Express is not in the path.
--
-- SAFE & IDEMPOTENT: can be re-run in the Supabase SQL Editor.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.user_page_permissions (
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  page_id     TEXT NOT NULL CHECK (page_id ~ '^[A-Za-z0-9_]{1,64}$'),
  can_view    BOOLEAN NOT NULL DEFAULT FALSE,
  can_create  BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit    BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete  BOOLEAN NOT NULL DEFAULT FALSE,
  can_export  BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by  UUID,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, page_id)
);

CREATE TABLE IF NOT EXISTS public.page_access_audit (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id         UUID,
  actor_name       TEXT NOT NULL,
  target_user_id   UUID NOT NULL,
  target_user_name TEXT,
  action           TEXT NOT NULL CHECK (action IN ('UPDATE', 'RESET', 'COPY')),
  previous         JSONB,
  new_permissions  JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_page_access_audit_target ON public.page_access_audit(target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_access_audit_created ON public.page_access_audit(created_at DESC);

ALTER TABLE public.user_page_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_access_audit ENABLE ROW LEVEL SECURITY;

-- Super Admin check (SECURITY DEFINER so it works regardless of profiles RLS)
CREATE OR REPLACE FUNCTION public.is_super_admin(p_uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_uid AND role = 'Super Admin' AND lower(coalesce(status, 'active')) = 'active'
  );
$$;

-- Table privileges: nobody writes these tables directly; writes go through the
-- functions below (Super Admin only). Reads are limited by RLS.
REVOKE ALL ON public.user_page_permissions FROM anon, authenticated;
REVOKE ALL ON public.page_access_audit FROM anon, authenticated;
GRANT SELECT ON public.user_page_permissions TO authenticated;
GRANT SELECT ON public.page_access_audit TO authenticated;
GRANT ALL ON public.user_page_permissions TO service_role;
GRANT ALL ON public.page_access_audit TO service_role;

DROP POLICY IF EXISTS upp_select_own_or_super ON public.user_page_permissions;
CREATE POLICY upp_select_own_or_super ON public.user_page_permissions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_super_admin((SELECT auth.uid()))));

DROP POLICY IF EXISTS paa_select_super ON public.page_access_audit;
CREATE POLICY paa_select_super ON public.page_access_audit
  FOR SELECT TO authenticated
  USING ((SELECT public.is_super_admin((SELECT auth.uid()))));

-- Evaluate the override layer for the calling user (used by RLS below).
CREATE OR REPLACE FUNCTION public.page_perm_allowed(p_page TEXT, p_action TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID := auth.uid();
  has_rows BOOLEAN;
  ok BOOLEAN;
BEGIN
  IF uid IS NULL THEN RETURN TRUE; END IF;                    -- service role / non-user contexts: other policies decide
  IF public.is_super_admin(uid) THEN RETURN TRUE; END IF;
  SELECT EXISTS (SELECT 1 FROM public.user_page_permissions WHERE user_id = uid) INTO has_rows;
  IF NOT has_rows THEN RETURN TRUE; END IF;                   -- not restricted: role rules only
  SELECT CASE p_action
           WHEN 'view'    THEN can_view
           WHEN 'create'  THEN can_create AND can_view
           WHEN 'edit'    THEN can_edit AND can_view
           WHEN 'delete'  THEN can_delete AND can_view
           WHEN 'export'  THEN can_export AND can_view
           WHEN 'approve' THEN can_approve AND can_view
           ELSE FALSE
         END
    INTO ok
    FROM public.user_page_permissions
   WHERE user_id = uid AND page_id = p_page;
  RETURN COALESCE(ok, FALSE);
END;
$$;

-- Internal writer. service_role only: the caller (Express, after verifying the
-- Super Admin token, or the wrapper below) supplies the actor.
CREATE OR REPLACE FUNCTION public.page_access_apply(
  p_actor UUID, p_actor_name TEXT, p_target UUID, p_perms JSONB, p_action TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target_role TEXT;
  target_name TEXT;
  prev JSONB;
  key TEXT;
  val JSONB;
BEGIN
  IF p_actor IS NOT NULL AND p_actor = p_target THEN
    RAISE EXCEPTION 'You cannot change your own page permissions' USING ERRCODE = '42501';
  END IF;
  SELECT role, name INTO target_role, target_name FROM public.profiles WHERE id = p_target;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;
  IF target_role = 'Super Admin' THEN
    RAISE EXCEPTION 'Super Admin access cannot be restricted' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_object_agg(page_id, jsonb_build_object(
           'view', can_view, 'create', can_create, 'edit', can_edit,
           'delete', can_delete, 'export', can_export, 'approve', can_approve)), '{}'::jsonb)
    INTO prev FROM public.user_page_permissions WHERE user_id = p_target;

  DELETE FROM public.user_page_permissions WHERE user_id = p_target;

  IF p_perms IS NOT NULL AND jsonb_typeof(p_perms) = 'object' THEN
    FOR key, val IN SELECT * FROM jsonb_each(p_perms) LOOP
      IF key !~ '^[A-Za-z0-9_]{1,64}$' OR jsonb_typeof(val) <> 'object' THEN CONTINUE; END IF;
      INSERT INTO public.user_page_permissions
        (user_id, page_id, can_view, can_create, can_edit, can_delete, can_export, can_approve, updated_by, updated_at)
      VALUES (
        p_target, key,
        COALESCE((val->>'view')::boolean, FALSE),
        COALESCE((val->>'create')::boolean, FALSE) AND COALESCE((val->>'view')::boolean, FALSE),
        COALESCE((val->>'edit')::boolean, FALSE) AND COALESCE((val->>'view')::boolean, FALSE),
        COALESCE((val->>'delete')::boolean, FALSE) AND COALESCE((val->>'view')::boolean, FALSE),
        COALESCE((val->>'export')::boolean, FALSE) AND COALESCE((val->>'view')::boolean, FALSE),
        COALESCE((val->>'approve')::boolean, FALSE) AND COALESCE((val->>'view')::boolean, FALSE),
        p_actor, NOW());
    END LOOP;
  END IF;

  INSERT INTO public.page_access_audit (actor_id, actor_name, target_user_id, target_user_name, action, previous, new_permissions)
  VALUES (p_actor, COALESCE(NULLIF(p_actor_name, ''), 'Super Admin'), p_target, target_name,
          p_action, prev,
          (SELECT COALESCE(jsonb_object_agg(page_id, jsonb_build_object(
             'view', can_view, 'create', can_create, 'edit', can_edit,
             'delete', can_delete, 'export', can_export, 'approve', can_approve)), '{}'::jsonb)
             FROM public.user_page_permissions WHERE user_id = p_target));

  RETURN jsonb_build_object('success', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.page_access_apply(UUID, TEXT, UUID, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.page_access_apply(UUID, TEXT, UUID, JSONB, TEXT) TO service_role;

-- Browser-callable wrapper (direct Supabase mode). Verifies the caller is a Super Admin.
CREATE OR REPLACE FUNCTION public.save_user_page_permissions(p_target UUID, p_perms JSONB, p_action TEXT DEFAULT 'UPDATE')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID := auth.uid();
  actor_name TEXT;
BEGIN
  IF uid IS NULL OR NOT public.is_super_admin(uid) THEN
    RAISE EXCEPTION 'Only a Super Admin can manage page access' USING ERRCODE = '42501';
  END IF;
  IF p_action NOT IN ('UPDATE', 'RESET', 'COPY') THEN p_action := 'UPDATE'; END IF;
  SELECT COALESCE(name, email) INTO actor_name FROM public.profiles WHERE id = uid;
  RETURN public.page_access_apply(uid, actor_name, p_target, p_perms, p_action);
END;
$$;

REVOKE ALL ON FUNCTION public.save_user_page_permissions(UUID, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_user_page_permissions(UUID, JSONB, TEXT) TO authenticated, service_role;

-- Restrictive RLS: ANDed with every existing permissive policy, so users with no
-- override rows are completely unaffected. Mapping mirrors TABLE_PAGE_MAP in
-- src/config/pagePermissionsConfig.ts.
DO $$
DECLARE
  m TEXT[][] := ARRAY[
    ['referrals','referrals'],['vulnerable_residents','vulnerable'],['challenging_behavior','challenging'],
    ['maintenance_records','maintenance'],['spcd_records','spcd'],['laundry_logs','laundry'],
    ['daily_laundry_logs','laundry'],['hot_food_logs','food'],['escalations','escalations'],
    ['documents','documents'],['public_transport_records','publicTransport'],['transport_feedback','publicTransport'],
    ['transport_challenges','publicTransport'],['transport_funding_requests','publicTransport'],['oyster_cards','publicTransport'],
    ['compliance_records','compliance'],['gp_appointments','gpAppointments'],['gp_registrations','gpAppointments'],
    ['rfa_welfare_checks','rfaWelfare'],['dispersal_records','dispersal'],['booklet_collections','booklets'],
    ['vcs_agencies','vcsDirectory'],['data_change_requests','requests'],['ir_records','irTracker'],
    ['food_wastage_records','foodWastage'],['daily_register_rooms','dailyRegisters'],['daily_register_records','dailyRegisters'],
    ['new_arrivals_records','dailyRegisters'],['eviction_records','dailyRegisters'],['welfare_checks','welfareChecks'],
    ['food_surveys','foodSurveys'],['food_meal_ratings','foodSurveys'],['room_checks','roomChecks'],
    ['room_check_items','roomChecks'],['peep_plans','peepTracker'],['peep_plan_history','peepTracker'],
    ['su_attendance_records','suAttendance'],['absence_followups','suAttendance'],['mh_complaint_welfare_checks','mhComplaintWelfare'],
    ['housekeeping_logs','housekeeping'],['housekeeping_room_logs','housekeeping'],['food_consumption_reports','foodConsumption'],
    ['food_box_requests','foodConsumption'],['ho_report_templates','documentBuilder'],['ho_report_records','documentBuilder'],
    ['doc_builder','documentBuilder']
  ];
  i INT;
  t TEXT;
  p TEXT;
BEGIN
  FOR i IN 1 .. array_length(m, 1) LOOP
    t := m[i][1]; p := m[i][2];
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    -- Only tables (not views) can carry policies.
    IF (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.' || t)) NOT IN ('r', 'p') THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS pap_view ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_view ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''view'')))', t, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_create ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_create ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT public.page_perm_allowed(%L, ''create'')))', t, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_edit ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_edit ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''edit''))) WITH CHECK ((SELECT public.page_perm_allowed(%L, ''edit'')))', t, p, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_delete ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_delete ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''delete'')))', t, p);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- Transport records linked to Service Users, and the room-move table (migration 034)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.transport_room_move_requests (
  id TEXT PRIMARY KEY,
  su_id TEXT,
  occupant_name TEXT,
  request_id TEXT,
  site_name TEXT,
  current_room TEXT,
  new_room TEXT,
  occupant_ref TEXT,
  requesting_staff TEXT,
  request_date TEXT,
  requested_move_date TEXT,
  preferred_transport_time TEXT,
  people_count INTEGER,
  bags_count INTEGER,
  transport_required BOOLEAN,
  transport_type TEXT,
  move_reason TEXT,
  accessibility_requirements TEXT,
  support_required TEXT,
  estimated_cost NUMERIC,
  approval_required BOOLEAN,
  approval_status TEXT,
  assigned_transport TEXT,
  completion_status TEXT,
  completion_date TEXT,
  staff_comments TEXT,
  notes TEXT,
  attachments JSONB DEFAULT '[]'::jsonb,
  attachment_url TEXT,
  file_url TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.transport_room_move_requests ADD COLUMN IF NOT EXISTS su_id TEXT;
ALTER TABLE public.transport_room_move_requests ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.transport_room_move_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.transport_room_move_requests ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.transport_room_move_requests ADD COLUMN IF NOT EXISTS occupant_name TEXT;
ALTER TABLE public.public_transport_records      ADD COLUMN IF NOT EXISTS su_ids JSONB;
ALTER TABLE public.transport_feedback            ADD COLUMN IF NOT EXISTS su_id TEXT;
ALTER TABLE public.transport_feedback            ADD COLUMN IF NOT EXISTS su_name TEXT;
ALTER TABLE public.transport_feedback            ADD COLUMN IF NOT EXISTS su_reference TEXT;
ALTER TABLE public.transport_funding_requests    ADD COLUMN IF NOT EXISTS su_id TEXT;

CREATE INDEX IF NOT EXISTS idx_transport_room_move_su ON public.transport_room_move_requests(su_id);
CREATE INDEX IF NOT EXISTS idx_transport_feedback_su ON public.transport_feedback(su_id);
CREATE INDEX IF NOT EXISTS idx_transport_funding_su ON public.transport_funding_requests(su_id);

DROP TRIGGER IF EXISTS trg_transport_room_move_requests_updated_at ON public.transport_room_move_requests;
CREATE TRIGGER trg_transport_room_move_requests_updated_at
  BEFORE UPDATE ON public.transport_room_move_requests
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

ALTER TABLE public.transport_room_move_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transport_room_move_requests FROM anon;
GRANT ALL ON public.transport_room_move_requests TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transport_room_move_requests TO authenticated;

DROP POLICY IF EXISTS p_transport_room_move_requests_auth_all ON public.transport_room_move_requests;
CREATE POLICY p_transport_room_move_requests_auth_all ON public.transport_room_move_requests
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Fruit Box is a fourth daily meal slot in su_meal_records (one row per SU, date and meal).
-- Only the meal_period CHECK changes: existing rows, history, triggers and RLS are untouched.
ALTER TABLE public.su_meal_records DROP CONSTRAINT IF EXISTS su_meal_period;
ALTER TABLE public.su_meal_records
  ADD CONSTRAINT su_meal_period CHECK (meal_period IN ('Breakfast', 'Lunch', 'Dinner', 'Fruit Box'));

-- Central email notifications: "New record" and "Record updated" rules per module.
-- Reuses email_notification_rules (one row per event). Adds only the columns the new settings need.
-- The master ON/OFF switch is stored in app_settings (id = 'email_notifications_master', value = {"enabled": true|false});
-- a missing row means ON, so nothing changes until a Super Admin switches it off.
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS body_template TEXT;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS include_link BOOLEAN DEFAULT true;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS trigger_fields JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS recipient_users JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS notify_site_manager BOOLEAN DEFAULT false;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS entity_table TEXT;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS event_kind TEXT;
ALTER TABLE public.email_notification_rules ADD COLUMN IF NOT EXISTS updated_by TEXT;
CREATE INDEX IF NOT EXISTS idx_notif_rules_entity ON public.email_notification_rules(entity_table);

-- Indexes for the filters and sorts the app actually issues, on the tables that grow every day.
-- Existing site / id / reference indexes are left as they are. Nothing here is created for a column that does not exist,
-- so the script is safe to run on any copy of the database and safe to re-run.
--
-- What is deliberately NOT here: trigram / full-text indexes. The app still searches records in the browser, so a text
-- index would cost every write and never be used. Add them together with database-side search (see the performance notes).
DO $$
DECLARE
  spec TEXT[][] := ARRAY[
    -- index name, table, column list
    ['idx_audit_trails_site_ts',       'audit_trails',            'site, timestamp DESC'],
    ['idx_maintenance_status',         'maintenance_records',     'defect_status'],
    ['idx_maintenance_reported_date',  'maintenance_records',     'reported_date DESC'],
    ['idx_referrals_status',           'referrals',               'status'],
    ['idx_referrals_date_referred',    'referrals',               'date_referred DESC'],
    ['idx_escalations_status',         'escalations',             'status'],
    ['idx_escalations_created',        'escalations',             'created_at DESC'],
    ['idx_compliance_status',          'compliance_records',      'status'],
    ['idx_transport_appt_date',        'public_transport_records','appointment_date DESC'],
    ['idx_transport_status',           'public_transport_records','status'],
    ['idx_gp_appt_date',               'gp_appointments',         'appointment_date DESC'],
    ['idx_rfa_date',                   'rfa_welfare_checks',      'date DESC'],
    ['idx_reg_records_register_date',  'daily_register_records',  'register_date DESC'],
    ['idx_laundry_logs_date',          'laundry_logs',            'date DESC'],
    ['idx_hot_food_logs_date',         'hot_food_logs',           'date DESC'],
    ['idx_housekeeping_logs_date',     'housekeeping_logs',       'date DESC'],
    ['idx_arrivals_status',            'new_arrivals_records',    'status'],
    ['idx_su_meal_records_su_date',    'su_meal_records',         'su_id, meal_date DESC']
  ];
  i INT;
  col TEXT;
  all_exist BOOLEAN;
BEGIN
  FOR i IN 1 .. array_length(spec, 1) LOOP
    all_exist := to_regclass('public.' || spec[i][2]) IS NOT NULL;
    IF all_exist THEN
      FOREACH col IN ARRAY string_to_array(regexp_replace(spec[i][3], '\s+(ASC|DESC)', '', 'gi'), ',') LOOP
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = spec[i][2] AND column_name = trim(col)
        ) THEN all_exist := false; END IF;
      END LOOP;
    END IF;
    IF all_exist THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (%s)', spec[i][1], spec[i][2], spec[i][3]);
    END IF;
  END LOOP;
END $$;

-- Removes the two sample suppliers that migration 004 inserted purely as demo data: Apex Facilities & Commercial Cleaning Ltd
-- and Direct Site Supplies & Maintenance Ltd. They showed up in the supplier lists and filters of Delivery Notes,
-- Vendor Invoices and Credit Card Bills.
--
-- The other four suppliers from that seed (Brakes, Total Commercial Laundry, British Gas, Enterprise) are real companies the
-- business may use, so they are left exactly as they are.
-- Only the two fixed ids below are touched. finance_bills.vendor_id is ON DELETE SET NULL, so deleting a sample supplier
-- that a bill points to would silently blank that bill's supplier; such a supplier is kept and set to inactive instead.
-- Safe to re-run.
DO $$
DECLARE
  demo_id UUID;
BEGIN
  IF to_regclass('public.finance_vendors') IS NULL THEN RETURN; END IF;
  FOREACH demo_id IN ARRAY ARRAY[
    '00000000-0000-0000-0001-000000000001'::uuid,
    '00000000-0000-0000-0001-000000000006'::uuid
  ] LOOP
    IF to_regclass('public.finance_bills') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.finance_bills WHERE vendor_id = demo_id) THEN
      UPDATE public.finance_vendors SET status = 'inactive' WHERE id = demo_id;
    ELSE
      DELETE FROM public.finance_vendors WHERE id = demo_id;
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- IR Tracker follow-up / updates log fields
ALTER TABLE public.ir_records
  ADD COLUMN IF NOT EXISTS follow_up TEXT,
  ADD COLUMN IF NOT EXISTS follow_up_date TEXT,
  ADD COLUMN IF NOT EXISTS follow_up_by TEXT,
  ADD COLUMN IF NOT EXISTS updates TEXT,
  ADD COLUMN IF NOT EXISTS updates_date TEXT,
  ADD COLUMN IF NOT EXISTS updates_by TEXT;

-- MH Complaint dates and responsible person
ALTER TABLE public.mh_complaint_welfare_checks
  ADD COLUMN IF NOT EXISTS received_date TEXT,
  ADD COLUMN IF NOT EXISTS due_date TEXT,
  ADD COLUMN IF NOT EXISTS closed_date TEXT,
  ADD COLUMN IF NOT EXISTS responsible_person TEXT,
  ADD COLUMN IF NOT EXISTS responsible_email TEXT;

-- De-duplication ledger for scheduled reminder emails (one row per reminder ever sent)
CREATE TABLE IF NOT EXISTS public.scheduled_notification_log (
  dedupe_key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  record_id TEXT,
  recipients TEXT,
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================================
-- 044: Site registers - orders, inventory, visits, audits, defects, action plans, meeting minutes.
-- GENERATED by scripts/generateSiteRegistersSql.ts from src/config/siteRegisters.ts. Idempotent: safe to run repeatedly.
-- Each register has its own table. Uploaded files are stored as JSON lists in their own columns; `data` keeps the full record.
-- =====================================================================

-- Booker Orders
CREATE TABLE IF NOT EXISTS public.order_booker (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  ordered_date TEXT,
  requested_delivery_date TEXT,
  received_status TEXT,
  received_date TEXT,
  ordered_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  delivery_note JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS ordered_date TEXT;
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS received_status TEXT;
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS ordered_list JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.order_booker ADD COLUMN IF NOT EXISTS delivery_note JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_order_booker_site ON public.order_booker(site);
CREATE INDEX IF NOT EXISTS idx_order_booker_date ON public.order_booker(ordered_date);
ALTER TABLE public.order_booker ENABLE ROW LEVEL SECURITY;

-- Milk Delivery
CREATE TABLE IF NOT EXISTS public.order_milk (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  ordered_date TEXT,
  supplier_name TEXT,
  item TEXT,
  ordered_quantity NUMERIC,
  received_quantity NUMERIC,
  requested_delivery_date TEXT,
  received_date TEXT,
  received_status TEXT,
  delivery_note JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS ordered_date TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS supplier_name TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS item TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS ordered_quantity NUMERIC;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS received_quantity NUMERIC;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS received_status TEXT;
ALTER TABLE public.order_milk ADD COLUMN IF NOT EXISTS delivery_note JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_order_milk_site ON public.order_milk(site);
CREATE INDEX IF NOT EXISTS idx_order_milk_date ON public.order_milk(ordered_date);
ALTER TABLE public.order_milk ENABLE ROW LEVEL SECURITY;

-- Water Delivery
CREATE TABLE IF NOT EXISTS public.order_water (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  request_date TEXT,
  received_date TEXT,
  supplier_name TEXT,
  quantity_ordered NUMERIC,
  quantity_received NUMERIC,
  empty_bottles_returned NUMERIC,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS request_date TEXT;
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS supplier_name TEXT;
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS quantity_ordered NUMERIC;
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS quantity_received NUMERIC;
ALTER TABLE public.order_water ADD COLUMN IF NOT EXISTS empty_bottles_returned NUMERIC;
CREATE INDEX IF NOT EXISTS idx_order_water_site ON public.order_water(site);
CREATE INDEX IF NOT EXISTS idx_order_water_date ON public.order_water(request_date);
ALTER TABLE public.order_water ENABLE ROW LEVEL SECURITY;

-- Fruits & Snacks
CREATE TABLE IF NOT EXISTS public.order_fruit_snacks (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  request_date TEXT,
  requested_delivery_date TEXT,
  item_name TEXT,
  quantity_requested NUMERIC,
  quantity_received NUMERIC,
  received_date TEXT,
  received_status TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS request_date TEXT;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS quantity_requested NUMERIC;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS quantity_received NUMERIC;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.order_fruit_snacks ADD COLUMN IF NOT EXISTS received_status TEXT;
CREATE INDEX IF NOT EXISTS idx_order_fruit_snacks_site ON public.order_fruit_snacks(site);
CREATE INDEX IF NOT EXISTS idx_order_fruit_snacks_date ON public.order_fruit_snacks(request_date);
ALTER TABLE public.order_fruit_snacks ENABLE ROW LEVEL SECURITY;

-- Bedding Inventory
CREATE TABLE IF NOT EXISTS public.inventory_bedding (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  request_date TEXT,
  requested_delivery_date TEXT,
  item_name TEXT,
  quantity_ordered NUMERIC,
  quantity_received NUMERIC,
  received_date TEXT,
  received_status TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS request_date TEXT;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS quantity_ordered NUMERIC;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS quantity_received NUMERIC;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.inventory_bedding ADD COLUMN IF NOT EXISTS received_status TEXT;
CREATE INDEX IF NOT EXISTS idx_inventory_bedding_site ON public.inventory_bedding(site);
CREATE INDEX IF NOT EXISTS idx_inventory_bedding_date ON public.inventory_bedding(request_date);
ALTER TABLE public.inventory_bedding ENABLE ROW LEVEL SECURITY;

-- Amazon Orders
CREATE TABLE IF NOT EXISTS public.order_amazon (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  request_date TEXT,
  requested_delivery_date TEXT,
  item_name TEXT,
  quantity_ordered NUMERIC,
  quantity_received NUMERIC,
  received_date TEXT,
  received_status TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS request_date TEXT;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS quantity_ordered NUMERIC;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS quantity_received NUMERIC;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.order_amazon ADD COLUMN IF NOT EXISTS received_status TEXT;
CREATE INDEX IF NOT EXISTS idx_order_amazon_site ON public.order_amazon(site);
CREATE INDEX IF NOT EXISTS idx_order_amazon_date ON public.order_amazon(request_date);
ALTER TABLE public.order_amazon ENABLE ROW LEVEL SECURITY;

-- Cutlery Inventory
CREATE TABLE IF NOT EXISTS public.inventory_cutlery (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  request_date TEXT,
  requested_delivery_date TEXT,
  item_name TEXT,
  quantity_ordered NUMERIC,
  quantity_received NUMERIC,
  received_date TEXT,
  received_status TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS request_date TEXT;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS requested_delivery_date TEXT;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS quantity_ordered NUMERIC;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS quantity_received NUMERIC;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS received_date TEXT;
ALTER TABLE public.inventory_cutlery ADD COLUMN IF NOT EXISTS received_status TEXT;
CREATE INDEX IF NOT EXISTS idx_inventory_cutlery_site ON public.inventory_cutlery(site);
CREATE INDEX IF NOT EXISTS idx_inventory_cutlery_date ON public.inventory_cutlery(request_date);
ALTER TABLE public.inventory_cutlery ENABLE ROW LEVEL SECURITY;

-- NHS
CREATE TABLE IF NOT EXISTS public.visit_nhs (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visitor_name TEXT,
  visiting_person_name TEXT,
  room_number TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_nhs ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_nhs ADD COLUMN IF NOT EXISTS visitor_name TEXT;
ALTER TABLE public.visit_nhs ADD COLUMN IF NOT EXISTS visiting_person_name TEXT;
ALTER TABLE public.visit_nhs ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.visit_nhs ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_nhs_site ON public.visit_nhs(site);
CREATE INDEX IF NOT EXISTS idx_visit_nhs_date ON public.visit_nhs(visit_date);
ALTER TABLE public.visit_nhs ENABLE ROW LEVEL SECURITY;

-- Police
CREATE TABLE IF NOT EXISTS public.visit_police (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visiting_person_name TEXT,
  room_number TEXT,
  visiting_su_name TEXT,
  cad_reference TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS visiting_person_name TEXT;
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS visiting_su_name TEXT;
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS cad_reference TEXT;
ALTER TABLE public.visit_police ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_police_site ON public.visit_police(site);
CREATE INDEX IF NOT EXISTS idx_visit_police_date ON public.visit_police(visit_date);
ALTER TABLE public.visit_police ENABLE ROW LEVEL SECURITY;

-- Ambulance
CREATE TABLE IF NOT EXISTS public.visit_ambulance (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visiting_su_name TEXT,
  room_number TEXT,
  cad_reference TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_ambulance ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_ambulance ADD COLUMN IF NOT EXISTS visiting_su_name TEXT;
ALTER TABLE public.visit_ambulance ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.visit_ambulance ADD COLUMN IF NOT EXISTS cad_reference TEXT;
ALTER TABLE public.visit_ambulance ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_ambulance_site ON public.visit_ambulance(site);
CREATE INDEX IF NOT EXISTS idx_visit_ambulance_date ON public.visit_ambulance(visit_date);
ALTER TABLE public.visit_ambulance ENABLE ROW LEVEL SECURITY;

-- Social Worker
CREATE TABLE IF NOT EXISTS public.visit_social_worker (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visitor_name TEXT,
  visiting_person_name TEXT,
  room_number TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_social_worker ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_social_worker ADD COLUMN IF NOT EXISTS visitor_name TEXT;
ALTER TABLE public.visit_social_worker ADD COLUMN IF NOT EXISTS visiting_person_name TEXT;
ALTER TABLE public.visit_social_worker ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.visit_social_worker ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_social_worker_site ON public.visit_social_worker(site);
CREATE INDEX IF NOT EXISTS idx_visit_social_worker_date ON public.visit_social_worker(visit_date);
ALTER TABLE public.visit_social_worker ENABLE ROW LEVEL SECURITY;

-- Contractors
CREATE TABLE IF NOT EXISTS public.visit_contractors (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  company_name TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_contractors ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_contractors ADD COLUMN IF NOT EXISTS company_name TEXT;
ALTER TABLE public.visit_contractors ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_contractors_site ON public.visit_contractors(site);
CREATE INDEX IF NOT EXISTS idx_visit_contractors_date ON public.visit_contractors(visit_date);
ALTER TABLE public.visit_contractors ENABLE ROW LEVEL SECURITY;

-- Routine Service Visit
CREATE TABLE IF NOT EXISTS public.visit_routine_service (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  company_name TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_routine_service ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_routine_service ADD COLUMN IF NOT EXISTS company_name TEXT;
ALTER TABLE public.visit_routine_service ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_routine_service_site ON public.visit_routine_service(site);
CREATE INDEX IF NOT EXISTS idx_visit_routine_service_date ON public.visit_routine_service(visit_date);
ALTER TABLE public.visit_routine_service ENABLE ROW LEVEL SECURITY;

-- Occupational Therapist
CREATE TABLE IF NOT EXISTS public.visit_occupational_therapist (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visitor_name TEXT,
  visiting_person_name TEXT,
  room_number TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_occupational_therapist ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_occupational_therapist ADD COLUMN IF NOT EXISTS visitor_name TEXT;
ALTER TABLE public.visit_occupational_therapist ADD COLUMN IF NOT EXISTS visiting_person_name TEXT;
ALTER TABLE public.visit_occupational_therapist ADD COLUMN IF NOT EXISTS room_number TEXT;
ALTER TABLE public.visit_occupational_therapist ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_occupational_therapist_site ON public.visit_occupational_therapist(site);
CREATE INDEX IF NOT EXISTS idx_visit_occupational_therapist_date ON public.visit_occupational_therapist(visit_date);
ALTER TABLE public.visit_occupational_therapist ENABLE ROW LEVEL SECURITY;

-- Other
CREATE TABLE IF NOT EXISTS public.visit_other (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  visitor_name TEXT,
  organisation TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.visit_other ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.visit_other ADD COLUMN IF NOT EXISTS visitor_name TEXT;
ALTER TABLE public.visit_other ADD COLUMN IF NOT EXISTS organisation TEXT;
ALTER TABLE public.visit_other ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_visit_other_site ON public.visit_other(site);
CREATE INDEX IF NOT EXISTS idx_visit_other_date ON public.visit_other(visit_date);
ALTER TABLE public.visit_other ENABLE ROW LEVEL SECURITY;

-- CRH Visits
CREATE TABLE IF NOT EXISTS public.crh_visits (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  name TEXT,
  company TEXT,
  purpose TEXT,
  visit_type TEXT,
  reports JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS purpose TEXT;
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS visit_type TEXT;
ALTER TABLE public.crh_visits ADD COLUMN IF NOT EXISTS reports JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_crh_visits_site ON public.crh_visits(site);
CREATE INDEX IF NOT EXISTS idx_crh_visits_date ON public.crh_visits(visit_date);
ALTER TABLE public.crh_visits ENABLE ROW LEVEL SECURITY;

-- UKVI Audit / Inspection
CREATE TABLE IF NOT EXISTS public.ukvi_audits (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  name TEXT,
  purpose TEXT,
  inspection_report JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations TEXT,
  action_plans JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS purpose TEXT;
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS inspection_report JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS recommendations TEXT;
ALTER TABLE public.ukvi_audits ADD COLUMN IF NOT EXISTS action_plans JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_ukvi_audits_site ON public.ukvi_audits(site);
CREATE INDEX IF NOT EXISTS idx_ukvi_audits_date ON public.ukvi_audits(visit_date);
ALTER TABLE public.ukvi_audits ENABLE ROW LEVEL SECURITY;

-- Council Audit
CREATE TABLE IF NOT EXISTS public.council_audits (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  name TEXT,
  purpose TEXT,
  report JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations TEXT,
  action_plans JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS purpose TEXT;
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS report JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS recommendations TEXT;
ALTER TABLE public.council_audits ADD COLUMN IF NOT EXISTS action_plans JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_council_audits_site ON public.council_audits(site);
CREATE INDEX IF NOT EXISTS idx_council_audits_date ON public.council_audits(visit_date);
ALTER TABLE public.council_audits ENABLE ROW LEVEL SECURITY;

-- Site Activities
CREATE TABLE IF NOT EXISTS public.site_activities (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  date_held TEXT,
  activity_name TEXT,
  activity_reports JSONB NOT NULL DEFAULT '[]'::jsonb,
  activity_pictures JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.site_activities ADD COLUMN IF NOT EXISTS date_held TEXT;
ALTER TABLE public.site_activities ADD COLUMN IF NOT EXISTS activity_name TEXT;
ALTER TABLE public.site_activities ADD COLUMN IF NOT EXISTS activity_reports JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.site_activities ADD COLUMN IF NOT EXISTS activity_pictures JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_site_activities_site ON public.site_activities(site);
CREATE INDEX IF NOT EXISTS idx_site_activities_date ON public.site_activities(date_held);
ALTER TABLE public.site_activities ENABLE ROW LEVEL SECURITY;

-- Other VCS Visits
CREATE TABLE IF NOT EXISTS public.other_vcs_visits (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  visit_date TEXT,
  name TEXT,
  company TEXT,
  purpose TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.other_vcs_visits ADD COLUMN IF NOT EXISTS visit_date TEXT;
ALTER TABLE public.other_vcs_visits ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.other_vcs_visits ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE public.other_vcs_visits ADD COLUMN IF NOT EXISTS purpose TEXT;
CREATE INDEX IF NOT EXISTS idx_other_vcs_visits_site ON public.other_vcs_visits(site);
CREATE INDEX IF NOT EXISTS idx_other_vcs_visits_date ON public.other_vcs_visits(visit_date);
ALTER TABLE public.other_vcs_visits ENABLE ROW LEVEL SECURITY;

-- CRH / HO Maintenance Defects
CREATE TABLE IF NOT EXISTS public.crh_maintenance_defects (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  date_raised TEXT,
  defect_number TEXT,
  defect_description TEXT,
  raised_by TEXT,
  category TEXT,
  close_due_date TEXT,
  closed_date TEXT,
  before_pictures JSONB NOT NULL DEFAULT '[]'::jsonb,
  after_pictures JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS date_raised TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS defect_number TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS defect_description TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS raised_by TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS close_due_date TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS closed_date TEXT;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS before_pictures JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.crh_maintenance_defects ADD COLUMN IF NOT EXISTS after_pictures JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_crh_maintenance_defects_site ON public.crh_maintenance_defects(site);
CREATE INDEX IF NOT EXISTS idx_crh_maintenance_defects_date ON public.crh_maintenance_defects(date_raised);
ALTER TABLE public.crh_maintenance_defects ENABLE ROW LEVEL SECURITY;

-- Action Plans
CREATE TABLE IF NOT EXISTS public.action_plans (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  category TEXT,
  date_raised TEXT,
  issue TEXT,
  action_required TEXT,
  person_responsible TEXT,
  target_date TEXT,
  status TEXT,
  completion_date TEXT,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS date_raised TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS issue TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS action_required TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS person_responsible TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS target_date TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS status TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS completion_date TEXT;
ALTER TABLE public.action_plans ADD COLUMN IF NOT EXISTS evidence JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_action_plans_site ON public.action_plans(site);
CREATE INDEX IF NOT EXISTS idx_action_plans_date ON public.action_plans(date_raised);
ALTER TABLE public.action_plans ENABLE ROW LEVEL SECURITY;

-- Staff Meetings
CREATE TABLE IF NOT EXISTS public.meeting_staff (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  meeting_date TEXT,
  meeting_title TEXT,
  attendees TEXT,
  minutes TEXT,
  actions_agreed TEXT,
  person_responsible TEXT,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS meeting_date TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS meeting_title TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS attendees TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS minutes TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS actions_agreed TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS person_responsible TEXT;
ALTER TABLE public.meeting_staff ADD COLUMN IF NOT EXISTS documents JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_meeting_staff_site ON public.meeting_staff(site);
CREATE INDEX IF NOT EXISTS idx_meeting_staff_date ON public.meeting_staff(meeting_date);
ALTER TABLE public.meeting_staff ENABLE ROW LEVEL SECURITY;

-- Residential Meetings
CREATE TABLE IF NOT EXISTS public.meeting_residential (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  meeting_date TEXT,
  meeting_title TEXT,
  attendees TEXT,
  minutes TEXT,
  actions_agreed TEXT,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS meeting_date TEXT;
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS meeting_title TEXT;
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS attendees TEXT;
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS minutes TEXT;
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS actions_agreed TEXT;
ALTER TABLE public.meeting_residential ADD COLUMN IF NOT EXISTS documents JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_meeting_residential_site ON public.meeting_residential(site);
CREATE INDEX IF NOT EXISTS idx_meeting_residential_date ON public.meeting_residential(meeting_date);
ALTER TABLE public.meeting_residential ENABLE ROW LEVEL SECURITY;

-- MDT Meetings
CREATE TABLE IF NOT EXISTS public.meeting_mdt (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  date_held TEXT,
  reason TEXT,
  notes TEXT,
  decisions TEXT,
  actions_agreed TEXT,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS date_held TEXT;
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS decisions TEXT;
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS actions_agreed TEXT;
ALTER TABLE public.meeting_mdt ADD COLUMN IF NOT EXISTS documents JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_meeting_mdt_site ON public.meeting_mdt(site);
CREATE INDEX IF NOT EXISTS idx_meeting_mdt_date ON public.meeting_mdt(date_held);
ALTER TABLE public.meeting_mdt ENABLE ROW LEVEL SECURITY;

-- Full access for signed-in users; who may do what is decided by the application's role permissions.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users order_booker' AND tablename = 'order_booker') THEN
    CREATE POLICY "Allow authenticated users order_booker" ON public.order_booker FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users order_milk' AND tablename = 'order_milk') THEN
    CREATE POLICY "Allow authenticated users order_milk" ON public.order_milk FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users order_water' AND tablename = 'order_water') THEN
    CREATE POLICY "Allow authenticated users order_water" ON public.order_water FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users order_fruit_snacks' AND tablename = 'order_fruit_snacks') THEN
    CREATE POLICY "Allow authenticated users order_fruit_snacks" ON public.order_fruit_snacks FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users inventory_bedding' AND tablename = 'inventory_bedding') THEN
    CREATE POLICY "Allow authenticated users inventory_bedding" ON public.inventory_bedding FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users order_amazon' AND tablename = 'order_amazon') THEN
    CREATE POLICY "Allow authenticated users order_amazon" ON public.order_amazon FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users inventory_cutlery' AND tablename = 'inventory_cutlery') THEN
    CREATE POLICY "Allow authenticated users inventory_cutlery" ON public.inventory_cutlery FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_nhs' AND tablename = 'visit_nhs') THEN
    CREATE POLICY "Allow authenticated users visit_nhs" ON public.visit_nhs FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_police' AND tablename = 'visit_police') THEN
    CREATE POLICY "Allow authenticated users visit_police" ON public.visit_police FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_ambulance' AND tablename = 'visit_ambulance') THEN
    CREATE POLICY "Allow authenticated users visit_ambulance" ON public.visit_ambulance FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_social_worker' AND tablename = 'visit_social_worker') THEN
    CREATE POLICY "Allow authenticated users visit_social_worker" ON public.visit_social_worker FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_contractors' AND tablename = 'visit_contractors') THEN
    CREATE POLICY "Allow authenticated users visit_contractors" ON public.visit_contractors FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_routine_service' AND tablename = 'visit_routine_service') THEN
    CREATE POLICY "Allow authenticated users visit_routine_service" ON public.visit_routine_service FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_occupational_therapist' AND tablename = 'visit_occupational_therapist') THEN
    CREATE POLICY "Allow authenticated users visit_occupational_therapist" ON public.visit_occupational_therapist FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users visit_other' AND tablename = 'visit_other') THEN
    CREATE POLICY "Allow authenticated users visit_other" ON public.visit_other FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users crh_visits' AND tablename = 'crh_visits') THEN
    CREATE POLICY "Allow authenticated users crh_visits" ON public.crh_visits FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users ukvi_audits' AND tablename = 'ukvi_audits') THEN
    CREATE POLICY "Allow authenticated users ukvi_audits" ON public.ukvi_audits FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users council_audits' AND tablename = 'council_audits') THEN
    CREATE POLICY "Allow authenticated users council_audits" ON public.council_audits FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users site_activities' AND tablename = 'site_activities') THEN
    CREATE POLICY "Allow authenticated users site_activities" ON public.site_activities FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users other_vcs_visits' AND tablename = 'other_vcs_visits') THEN
    CREATE POLICY "Allow authenticated users other_vcs_visits" ON public.other_vcs_visits FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users crh_maintenance_defects' AND tablename = 'crh_maintenance_defects') THEN
    CREATE POLICY "Allow authenticated users crh_maintenance_defects" ON public.crh_maintenance_defects FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users action_plans' AND tablename = 'action_plans') THEN
    CREATE POLICY "Allow authenticated users action_plans" ON public.action_plans FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users meeting_staff' AND tablename = 'meeting_staff') THEN
    CREATE POLICY "Allow authenticated users meeting_staff" ON public.meeting_staff FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users meeting_residential' AND tablename = 'meeting_residential') THEN
    CREATE POLICY "Allow authenticated users meeting_residential" ON public.meeting_residential FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users meeting_mdt' AND tablename = 'meeting_mdt') THEN
    CREATE POLICY "Allow authenticated users meeting_mdt" ON public.meeting_mdt FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Page access: users with per-page overrides are limited on these tables to the page they belong to (mirrors TABLE_PAGE_MAP).
DO $$
DECLARE
  m TEXT[][] := ARRAY[
    ['order_booker','food'],
    ['order_milk','food'],
    ['order_water','food'],
    ['order_fruit_snacks','food'],
    ['inventory_bedding','laundry'],
    ['order_amazon','financeDeliveryNotes'],
    ['inventory_cutlery','food'],
    ['visit_nhs','compliance'],
    ['visit_police','compliance'],
    ['visit_ambulance','compliance'],
    ['visit_social_worker','compliance'],
    ['visit_contractors','compliance'],
    ['visit_routine_service','compliance'],
    ['visit_occupational_therapist','compliance'],
    ['visit_other','compliance'],
    ['crh_visits','compliance'],
    ['ukvi_audits','compliance'],
    ['council_audits','compliance'],
    ['site_activities','compliance'],
    ['other_vcs_visits','vcsDirectory'],
    ['crh_maintenance_defects','maintenance'],
    ['action_plans','compliance'],
    ['meeting_staff','compliance'],
    ['meeting_residential','compliance'],
    ['meeting_mdt','compliance']
  ];
  i INT;
  t TEXT;
  p TEXT;
BEGIN
  FOR i IN 1 .. array_length(m, 1) LOOP
    t := m[i][1]; p := m[i][2];
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    -- Only tables (not views) can carry policies.
    IF (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.' || t)) NOT IN ('r', 'p') THEN CONTINUE; END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS pap_view ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_view ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''view'')))', t, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_create ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_create ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT public.page_perm_allowed(%L, ''create'')))', t, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_edit ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_edit ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''edit''))) WITH CHECK ((SELECT public.page_perm_allowed(%L, ''edit'')))', t, p, p);

    EXECUTE format('DROP POLICY IF EXISTS pap_delete ON public.%I', t);
    EXECUTE format('CREATE POLICY pap_delete ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((SELECT public.page_perm_allowed(%L, ''delete'')))', t, p);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- Service User onboarding checklist (same as db/migrations/045_su_onboarding.sql)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.su_onboarding (
  id TEXT PRIMARY KEY,
  su_id TEXT NOT NULL REFERENCES public.service_users(id) ON DELETE CASCADE,
  port_reference TEXT,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  documents JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Draft',
  completed_at TEXT,
  completed_by TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT su_onboarding_one_per_su UNIQUE (su_id),
  CONSTRAINT su_onboarding_status CHECK (status IN ('Draft', 'Onboarded'))
);
-- Extra items staff add to a checklist (title + text, or title + files). Added after the first release, so also added to existing tables.
ALTER TABLE public.su_onboarding ADD COLUMN IF NOT EXISTS custom_items JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS idx_su_onboarding_su ON public.su_onboarding(su_id);
CREATE INDEX IF NOT EXISTS idx_su_onboarding_status ON public.su_onboarding(status);
ALTER TABLE public.su_onboarding ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated users su_onboarding' AND tablename = 'su_onboarding') THEN
    CREATE POLICY "Allow authenticated users su_onboarding" ON public.su_onboarding FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Only the server (service role) reads or writes the reminder send log.
ALTER TABLE IF EXISTS public.scheduled_notification_log ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
