-- =====================================================================
-- Restore access for signed-in staff after 01_close_anonymous_access.sql.
--
-- 01 switched row level security on for every table. Tables that had no rule
-- for signed-in users then returned nothing. This adds that rule, for staff
-- whose profile is Active only, so a self-registered account (created
-- Inactive) sees nothing but its own profile.
--
-- Table privileges are not changed: server-only tables stay server-only.
-- Run in the Supabase SQL Editor. Safe to re-run.
-- =====================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND coalesce(status, 'Active') = 'Active')
$$;
REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated, service_role;

DO $$
DECLARE
  t TEXT;
  -- The application's own tables: staff work in all of these. They get the rule even when
  -- another rule already exists, because that rule may not let staff read.
  app_tables TEXT[] := ARRAY[
    'profiles',
    'sites',
    'user_groups',
    'property_user_assignments',
    'laundry_logs',
    'hot_food_logs',
    'audit_trails',
    'referrals',
    'vulnerable_residents',
    'challenging_behavior',
    'maintenance_records',
    'spcd_records',
    'escalations',
    'documents',
    'data_change_requests',
    'password_audit_logs',
    'email_notification_rules',
    'email_notification_logs',
    'public_transport_records',
    'compliance_records',
    'gp_appointments',
    'rfa_welfare_checks',
    'dispersal_records',
    'booklet_collections',
    'vcs_agencies',
    'field_options',
    'role_permissions',
    'app_settings',
    'table_schemas',
    'audit_logs',
    'food_records',
    'laundry_records',
    'properties',
    'property_rooms',
    'property_facilities',
    'property_assets',
    'property_compliance',
    'property_documents',
    'property_contacts',
    'service_users',
    'service_user_contacts',
    'service_user_household',
    'service_user_support',
    'service_user_documents',
    'placements',
    'welfare_checks',
    'food_surveys',
    'food_meal_ratings',
    'room_checks',
    'room_check_items',
    'ir_records',
    'food_wastage_records',
    'daily_register_rooms',
    'daily_register_records',
    'new_arrivals_records',
    'eviction_records',
    'room_beds',
    'inventory_items',
    'property_inventory_stock',
    'room_inventory',
    'inventory_movements',
    'room_kit_templates',
    'room_issues',
    'room_activity_log',
    'mh_complaint_welfare_checks',
    'daily_laundry_logs',
    'housekeeping_logs',
    'housekeeping_room_logs',
    'food_consumption_reports',
    'food_box_requests',
    'gp_registrations',
    'peep_plans',
    'peep_plan_history',
    'su_attendance_records',
    'absence_followups',
    'su_hc2_details',
    'oyster_cards',
    'oyster_card_events',
    'su_meal_records',
    'su_meal_record_history',
    'su_education_details',
    'family_groups',
    'family_members',
    'su_archive_requests',
    'transport_funding_requests',
    'transport_funding_status_history',
    'oyster_card_transactions',
    'ho_report_templates',
    'ho_report_records',
    'ho_report_audit_logs',
    'service_user_report_history'
  ];
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.relrowsecurity
      AND (c.relname = ANY (app_tables) OR NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = c.relname
          AND p.roles && ARRAY['authenticated', 'public']::name[]))
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS staff_access ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY staff_access ON public.%I FOR ALL TO authenticated USING ((SELECT public.is_active_staff())) WITH CHECK ((SELECT public.is_active_staff()))',
      t);
  END LOOP;
END $$;

-- Anyone signed in can read their own profile, so a blocked account is told why.
DROP POLICY IF EXISTS own_profile ON public.profiles;
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Anything listed here can still hide rows from staff; empty is the good result
SELECT tablename, policyname, cmd, qual FROM pg_policies
WHERE schemaname = 'public' AND permissive = 'RESTRICTIVE';
