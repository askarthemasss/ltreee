-- Service-only durable SEO admission. No provider payloads or credentials are stored.
CREATE TABLE public.seo_generation_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  admitted_at timestamptz NOT NULL,
  lease_until timestamptz NOT NULL,
  finished_at timestamptz
);
ALTER TABLE public.seo_generation_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.seo_generation_attempts FROM PUBLIC, anon, authenticated, service_role;
CREATE INDEX seo_generation_attempts_admitted_idx ON public.seo_generation_attempts(admitted_at);
CREATE INDEX seo_generation_attempts_user_idx ON public.seo_generation_attempts(user_id, admitted_at);

CREATE FUNCTION public.reserve_seo_generation(
  p_user_id uuid, p_user_limit integer, p_global_limit integer, p_global_concurrent integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_now timestamptz;
  v_day timestamptz;
  v_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_user_limit IS NULL OR p_user_limit NOT BETWEEN 1 AND 20
    OR p_global_limit IS NULL OR p_global_limit NOT BETWEEN 1 AND 200
    OR p_global_concurrent IS NULL OR p_global_concurrent NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'invalid SEO admission parameters' USING ERRCODE='22023';
  END IF;
  -- All admissions serialize across instances. Never release before the transaction commits.
  PERFORM pg_catalog.pg_advisory_xact_lock(164629648, 11);
  v_now := pg_catalog.clock_timestamp();
  v_day := pg_catalog.date_trunc('day', v_now, 'UTC');
  DELETE FROM public.seo_generation_attempts WHERE admitted_at < v_day - interval '1 day'
    AND lease_until <= v_now;
  IF (SELECT count(*) FROM public.seo_generation_attempts WHERE admitted_at >= v_day AND user_id = p_user_id) >= p_user_limit THEN
    RETURN jsonb_build_object('status','user_limit');
  END IF;
  IF (SELECT count(*) FROM public.seo_generation_attempts WHERE admitted_at >= v_day) >= p_global_limit THEN
    RETURN jsonb_build_object('status','global_limit');
  END IF;
  IF EXISTS (SELECT 1 FROM public.seo_generation_attempts WHERE user_id=p_user_id AND finished_at IS NULL AND lease_until>v_now)
     OR (SELECT count(*) FROM public.seo_generation_attempts WHERE finished_at IS NULL AND lease_until>v_now) >= p_global_concurrent THEN
    RETURN jsonb_build_object('status','busy');
  END IF;
  INSERT INTO public.seo_generation_attempts(user_id, admitted_at, lease_until)
    VALUES(p_user_id, v_now, v_now + interval '90 seconds') RETURNING id INTO v_id;
  RETURN jsonb_build_object('status','reserved','id',v_id);
END;
$$;
CREATE FUNCTION public.finish_seo_generation(p_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE public.seo_generation_attempts SET finished_at=pg_catalog.clock_timestamp()
    WHERE id=p_id AND user_id=p_user_id AND finished_at IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_seo_generation(uuid,integer,integer,integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_seo_generation(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_seo_generation(uuid,integer,integer,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_seo_generation(uuid,uuid) TO service_role;
