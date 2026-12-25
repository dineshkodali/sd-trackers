-- =====================================================================
-- Second step, ONLY when the app runs on the Node/Docker server.
--
-- Removes the "any signed-in account may do anything" policies, so that all
-- data goes through the server, which enforces roles and site restrictions.
-- A browser-only (static hosting) deployment STOPS WORKING after this.
-- Run 01_close_anonymous_access.sql first. Safe to re-run.
-- =====================================================================
BEGIN;

DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND roles = ARRAY['authenticated']::name[]
      AND cmd = 'ALL' AND qual = 'true'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
