\set ON_ERROR_STOP on
-- Run only against a fresh disposable local database, never hosted data.
DO $$ BEGIN
  IF current_database() <> 'ltreee_project_date_test'
    OR EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public') THEN
    RAISE EXCEPTION 'Refusing unexpected project date test database';
  END IF;
END $$;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE TABLE public.projects (
  id integer PRIMARY KEY,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.projects TO authenticated;
-- Existing dates must not be rewritten when the protection is installed.
INSERT INTO public.projects VALUES (1, 'Existing project', '2020-01-01T00:00:00Z');
\ir ../drizzle/migrations/0006_protect_project_creation_dates.sql
SET ROLE authenticated;
INSERT INTO public.projects VALUES (2, 'New project', '2099-01-01T00:00:00Z');
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM public.projects WHERE id = 2
    AND created_at BETWEEN statement_timestamp() - interval '1 minute' AND statement_timestamp()) THEN
    RAISE EXCEPTION 'Creator supplied insert date was not replaced';
  END IF;
END $$;
UPDATE public.projects SET title = 'Edited project', created_at = '2099-01-01T00:00:00Z' WHERE id = 1;
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM public.projects WHERE id = 1
    AND title = 'Edited project' AND created_at = '2020-01-01T00:00:00Z') THEN
    RAISE EXCEPTION 'Update changed creation date or prevented ordinary edit';
  END IF;
END $$;
RESET ROLE;