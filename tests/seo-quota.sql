\set ON_ERROR_STOP on
-- This script is only for the disposable PostgreSQL job AFTER tests/migrations.sql.
DO $$ BEGIN
  IF current_database() <> 'ltreee_migration_test' OR current_user <> 'postgres'
    OR NOT EXISTS (SELECT FROM public.profiles WHERE username='fixture-owner')
    OR to_regclass('public.seo_generation_attempts') IS NOT NULL THEN
    RAISE EXCEPTION 'refusing unexpected SEO fixture database';
  END IF;
END $$;
\ir ../supabase/migrations/20261226090000_seo_generation_budget.sql
BEGIN;
DO $$
DECLARE r name;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role']::name[] LOOP
    IF has_table_privilege(r,'public.seo_generation_attempts','SELECT, INSERT, UPDATE, DELETE') THEN
      RAISE EXCEPTION 'direct attempt access must be revoked for %', r;
    END IF;
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon','authenticated']::name[] LOOP
    IF has_function_privilege(r,'public.reserve_seo_generation(uuid,integer,integer,integer)','EXECUTE') OR
       has_function_privilege(r,'public.finish_seo_generation(uuid,uuid)','EXECUTE') THEN
      RAISE EXCEPTION 'client RPC access must be revoked';
    END IF;
  END LOOP;
END $$;
SET ROLE service_role;
DO $$
DECLARE
  a uuid := '00000000-0000-4000-8000-000000000011';
  b uuid := '00000000-0000-4000-8000-000000000012';
  c uuid := '00000000-0000-4000-8000-000000000013';
  v jsonb;
  id uuid;
BEGIN
  BEGIN
    PERFORM public.reserve_seo_generation(a,0,5,2);
    RAISE EXCEPTION 'invalid config admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  v:=public.reserve_seo_generation(a,2,3,2);
  IF v->>'status'<>'reserved' THEN RAISE EXCEPTION 'first denied'; END IF;
  id:=(v->>'id')::uuid;
  IF public.finish_seo_generation(id,b) THEN RAISE EXCEPTION 'cross-user finish'; END IF;
  IF public.reserve_seo_generation(a,2,3,2)->>'status'<>'busy' THEN RAISE EXCEPTION 'same user overlap'; END IF;
  IF public.reserve_seo_generation(b,2,3,2)->>'status'<>'reserved' THEN RAISE EXCEPTION 'second user denied'; END IF;
  IF public.reserve_seo_generation(c,2,3,2)->>'status'<>'busy' THEN RAISE EXCEPTION 'global concurrency bypass'; END IF;
  IF NOT public.finish_seo_generation(id,a) THEN RAISE EXCEPTION 'finalization failed'; END IF;
  IF public.reserve_seo_generation(a,2,3,2)->>'status'<>'reserved' THEN RAISE EXCEPTION 'released slot not available'; END IF;
  IF public.reserve_seo_generation(a,2,3,2)->>'status'<>'user_limit' THEN RAISE EXCEPTION 'per-user daily limit bypass'; END IF;
  IF public.reserve_seo_generation(c,2,3,2)->>'status'<>'global_limit' THEN RAISE EXCEPTION 'global daily limit bypass'; END IF;
END $$;
RESET ROLE;
UPDATE public.seo_generation_attempts SET lease_until=clock_timestamp()-interval '1 second';
SET ROLE service_role;
DO $$ BEGIN
  IF public.reserve_seo_generation('00000000-0000-4000-8000-000000000013',2,5,2)->>'status'<>'reserved'
  THEN RAISE EXCEPTION 'expired lease did not release concurrency'; END IF;
  IF public.reserve_seo_generation('00000000-0000-4000-8000-000000000011',2,5,2)->>'status'<>'user_limit'
  THEN RAISE EXCEPTION 'expired attempt not charged'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
