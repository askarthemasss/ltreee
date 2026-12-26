\set ON_ERROR_STOP on
-- Only a fresh local fixture; CI creates this exact disposable DB.
DO $$ BEGIN
 IF current_database() <> 'ltreee_migration_test' OR current_user <> 'postgres'
 OR EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public') THEN
 RAISE EXCEPTION 'Refusing nonempty or unexpected migration test database'; END IF;
END $$;
CREATE ROLE authenticated;
CREATE ROLE anon;
CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
CREATE TABLE storage.objects(bucket_id text, name text);
CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS
$$ SELECT string_to_array($1,'/') $$;
\ir ../supabase/migrations/20260812184321_de0189bc-e5e9-4d69-a0bf-79ee1add0f89.sql
\ir ../supabase/migrations/20260908071722_a8bfd058-7ec6-40eb-8be5-9845a5284202.sql
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
INSERT INTO public.profiles(id,user_id,username,is_published) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','arena',true),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','other',true);
\ir ../supabase/migrations/20261226050000_reserve_static_usernames.sql
\ir ../supabase/migrations/20261226050100_atomic_reorders.sql
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
DO $$ BEGIN
  BEGIN INSERT INTO public.profiles(user_id,username) VALUES(auth.uid(),'developers');
    RAISE EXCEPTION 'reserved insert succeeded';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
UPDATE public.profiles SET display_name='Legacy unchanged' WHERE user_id=auth.uid();
DO $$ BEGIN
 IF NOT EXISTS (SELECT FROM public.profiles WHERE user_id=auth.uid() AND username='arena' AND display_name='Legacy unchanged') THEN RAISE EXCEPTION 'legacy row changed'; END IF;
 BEGIN UPDATE public.profiles SET username='leaderboard' WHERE user_id=auth.uid();
  RAISE EXCEPTION 'reserved update succeeded';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
UPDATE public.profiles SET username='fixture-owner' WHERE user_id=auth.uid();
RESET ROLE;
INSERT INTO public.links(id,profile_id,title,url,display_order) VALUES
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','A','https://example.invalid',0),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','B','https://example.invalid',1),
 ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000002','C','https://example.invalid',0);
INSERT INTO public.projects(id,profile_id,title,display_order)
SELECT id,profile_id,title,display_order FROM public.links;
CREATE FUNCTION public.fail_fixture_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.title='B' AND NEW.display_order=0 THEN RAISE EXCEPTION 'fixture write error' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fail_link BEFORE UPDATE ON public.links FOR EACH ROW EXECUTE FUNCTION public.fail_fixture_order();
CREATE TRIGGER fail_project BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.fail_fixture_order();
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
DO $$
DECLARE t text; p uuid := '10000000-0000-0000-0000-000000000001';
 a uuid[] := ARRAY['20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002']::uuid[];
 b uuid[] := ARRAY['20000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001']::uuid[];
 actual uuid[];
BEGIN
 FOREACH t IN ARRAY ARRAY['links','projects'] LOOP
  BEGIN EXECUTE format('SELECT public.reorder_%I($1,$2,$3)',t) USING p,a,b;
   RAISE EXCEPTION 'expected injected error' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  EXECUTE format('SELECT array_agg(id ORDER BY display_order,id) FROM public.%I WHERE profile_id=$1',t) INTO actual USING p;
  IF actual <> a THEN RAISE EXCEPTION 'partial write'; END IF;
  BEGIN EXECUTE format('SELECT public.reorder_%I($1,$2,$3)',t) USING p,a,ARRAY[a[1],a[1]];
   RAISE EXCEPTION 'duplicate order accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN EXECUTE format('SELECT public.reorder_%I($1,$2,$3)',t) USING '10000000-0000-0000-0000-000000000002'::uuid,ARRAY[]::uuid[],ARRAY[]::uuid[];
   RAISE EXCEPTION 'foreign owner accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
END $$;
RESET ROLE;
DROP TRIGGER fail_link ON public.links;
DROP TRIGGER fail_project ON public.projects;
SET ROLE authenticated;
DO $$
DECLARE t text; p uuid := '10000000-0000-0000-0000-000000000001';
 a uuid[] := ARRAY['20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002']::uuid[];
 b uuid[] := ARRAY['20000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001']::uuid[];
 actual uuid[];
BEGIN
 FOREACH t IN ARRAY ARRAY['links','projects'] LOOP
  EXECUTE format('SELECT public.reorder_%I($1,$2,$3)',t) USING p,a,b;
  EXECUTE format('SELECT array_agg(id ORDER BY display_order,id) FROM public.%I WHERE profile_id=$1',t) INTO actual USING p;
  IF actual <> b THEN RAISE EXCEPTION 'order not persisted'; END IF;
  BEGIN EXECUTE format('SELECT public.reorder_%I($1,$2,$3)',t) USING p,a,a;
   RAISE EXCEPTION 'stale order accepted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
 END LOOP;
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.reorder_links('10000000-0000-0000-0000-000000000001',ARRAY[]::uuid[],ARRAY[]::uuid[]);
  RAISE EXCEPTION 'anonymous RPC accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
