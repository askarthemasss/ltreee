ALTER TABLE public.project_events
  ADD COLUMN IF NOT EXISTS nonce text;

CREATE UNIQUE INDEX IF NOT EXISTS project_events_nonce_project_kind_key
  ON public.project_events (nonce, project_id, kind)
  WHERE nonce IS NOT NULL;

REVOKE SELECT (show_email, show_phone) ON public.profiles FROM anon;