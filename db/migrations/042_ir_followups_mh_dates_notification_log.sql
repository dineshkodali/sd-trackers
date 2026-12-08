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
