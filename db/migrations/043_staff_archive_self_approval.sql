-- =====================================================================
-- Migration 043: Staff may archive Service Users and approve archive requests themselves
--
-- Before: only managers could raise an archive request, and nobody could decide their own request.
-- Now:    the front-line "Staff" role can raise archive / restore requests and can approve them, including their
--         own. A self-approval is recorded on the request (self_approved = true) and written to the activity log, so
--         it stays visible and auditable. Every other role keeps the rule that you cannot decide your own request.
--
-- SAFE & IDEMPOTENT. Rollback notes are at the bottom.
-- =====================================================================

ALTER TABLE public.su_archive_requests ADD COLUMN IF NOT EXISTS self_approved BOOLEAN NOT NULL DEFAULT FALSE;

-- Separation of duties now has one documented exception: a Staff self-approval, flagged on the row.
ALTER TABLE public.su_archive_requests DROP CONSTRAINT IF EXISTS su_archive_no_self_decision;
ALTER TABLE public.su_archive_requests ADD CONSTRAINT su_archive_no_self_decision
  CHECK (status NOT IN ('Approved', 'Rejected') OR decided_by_id <> requested_by_id OR self_approved);

-- The decision function gains the caller's role. Old 5-argument version is replaced, not overloaded.
DROP FUNCTION IF EXISTS public.decide_su_archive_request(TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.decide_su_archive_request(
  p_request_id TEXT, p_decision TEXT, p_decision_reason TEXT, p_user_id TEXT, p_user_name TEXT, p_user_role TEXT DEFAULT NULL
)
RETURNS public.su_archive_requests AS $$
DECLARE
  req public.su_archive_requests;
  su RECORD;
  v_self BOOLEAN := FALSE;
BEGIN
  IF p_decision NOT IN ('Approved', 'Rejected', 'Cancelled') THEN RAISE EXCEPTION 'Invalid decision' USING ERRCODE = '22023'; END IF;
  SELECT * INTO req FROM public.su_archive_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002'; END IF;
  IF req.status <> 'Pending' THEN RAISE EXCEPTION 'This request has already been decided' USING ERRCODE = '23505'; END IF;
  IF p_decision IN ('Approved', 'Rejected') AND req.requested_by_id = p_user_id THEN
    IF COALESCE(p_user_role, '') = 'Staff' THEN
      v_self := TRUE;  -- Staff may decide their own request; it is flagged and logged
    ELSE
      RAISE EXCEPTION 'You cannot approve or reject your own request' USING ERRCODE = '42501';
    END IF;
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
         decision_reason = NULLIF(btrim(COALESCE(p_decision_reason, '')), ''), self_approved = v_self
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

REVOKE ALL ON FUNCTION public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;
-- Direct (browser) mode, same as migration 025
GRANT EXECUTE ON FUNCTION public.decide_su_archive_request(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) TO authenticated, anon;

-- Staff may now raise archive requests: the role permission defaults to on (an admin can still switch it off in Roles).
UPDATE public.role_permissions SET can_archive_restore = TRUE WHERE id = 'Staff' AND can_archive_restore IS NOT TRUE;

-- ---------------------------------------------------------------------
-- Rollback (manual): restore the 5-argument function from migration 021, drop the self_approved column,
-- recreate the su_archive_no_self_decision constraint as in migration 021.
-- ---------------------------------------------------------------------
