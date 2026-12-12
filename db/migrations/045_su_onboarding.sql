-- =====================================================================
-- 045: Service User onboarding checklist (completed in the New Arrival form, kept on the SU profile).
-- One row per Service User. `answers` holds the checklist answers; `documents` holds the uploaded proof
-- (occupancy agreement, signatures) as JSON lists. Idempotent: safe to run repeatedly.
-- =====================================================================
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

NOTIFY pgrst, 'reload schema';
