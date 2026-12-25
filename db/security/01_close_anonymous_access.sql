-- =====================================================================
-- Close all anonymous (not signed in) access to the database.
--
-- Run in the Supabase SQL Editor. Safe to re-run. Signed-in users and the
-- application server are not affected.
-- =====================================================================
BEGIN;

DO $$
DECLARE
  p RECORD;
  f RECORD;
BEGIN
  -- Functions are executable by PUBLIC by default: keep what signed-in users and
  -- the server can run today, then take the public grant away.
  FOR f IN
    SELECT pr.oid::regprocedure AS sig,
           has_function_privilege('authenticated', pr.oid, 'EXECUTE') AS auth_can,
           has_function_privilege('service_role', pr.oid, 'EXECUTE') AS service_can
    FROM pg_proc pr
    WHERE pr.pronamespace = 'public'::regnamespace AND pr.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = pr.oid AND d.deptype = 'e')
  LOOP
    IF f.auth_can THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
    IF f.service_can THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig); END IF;
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.sig);
  END LOOP;

  -- Policies written only for anonymous visitors.
  FOR p IN
    SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname IN ('public', 'storage') AND roles = ARRAY['anon']::name[]
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;

  -- Row level security on every application table.
  FOR p IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p.tablename);
  END LOOP;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, PUBLIC;

-- Tables created later must not be opened to visitors automatically.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

NOTIFY pgrst, 'reload schema';
COMMIT;
