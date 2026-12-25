-- Repairs "Database error finding users": Supabase Auth cannot read banned_until = 'infinity',
-- which archiving or deleting a user used to write. Those users stay blocked from signing in.
-- Run once in the Supabase SQL Editor. Safe to run again.
BEGIN;

-- Stop the archive function writing it again
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f' AND p.prosrc LIKE '%banned_until%' AND p.prosrc LIKE '%''infinity''%'
  LOOP
    EXECUTE replace(pg_get_functiondef(f.oid), '''infinity''::TIMESTAMPTZ', '''2999-01-01''::TIMESTAMPTZ');
  END LOOP;
END $$;

-- Repair accounts already affected, and report what was found
WITH repaired AS (
  UPDATE auth.users SET banned_until = '2999-01-01' WHERE banned_until = 'infinity' RETURNING 1
)
SELECT
  (SELECT count(*) FROM repaired) AS repaired_accounts,
  (SELECT count(*) FROM auth.users
    WHERE confirmation_token IS NULL OR recovery_token IS NULL
       OR email_change IS NULL OR email_change_token_new IS NULL) AS accounts_with_empty_tokens;

COMMIT;
