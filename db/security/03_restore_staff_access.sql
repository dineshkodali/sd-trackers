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
DECLARE t RECORD;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.relrowsecurity
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = c.relname
          AND p.roles && ARRAY['authenticated', 'public']::name[])
  LOOP
    EXECUTE format(
      'CREATE POLICY staff_access ON public.%I FOR ALL TO authenticated USING ((SELECT public.is_active_staff())) WITH CHECK ((SELECT public.is_active_staff()))',
      t.relname);
  END LOOP;
END $$;

-- Anyone signed in can read their own profile, so a blocked account is told why.
DROP POLICY IF EXISTS own_profile ON public.profiles;
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());

NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT count(*) AS tables_opened_to_staff,
       (SELECT count(*) FROM public.profiles WHERE coalesce(status, 'Active') = 'Active') AS active_staff
FROM pg_policies WHERE schemaname = 'public' AND policyname = 'staff_access';
