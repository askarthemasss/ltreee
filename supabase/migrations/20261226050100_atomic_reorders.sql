-- Atomic owner-scoped reorder, with compare-and-set against the displayed order.

CREATE FUNCTION public.reorder_links(p_profile_id uuid, p_expected_ids uuid[], p_ordered_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE actual_ids uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.profiles
    WHERE id = p_profile_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not owned by caller' USING ERRCODE = '42501';
  END IF;
  -- Lock all existing children; the profile lock also serializes concurrent
  -- reorder calls and conflicts with foreign-key checks for new children.
  PERFORM 1 FROM public.links WHERE profile_id = p_profile_id FOR UPDATE;
  SELECT COALESCE(array_agg(id ORDER BY display_order, id), ARRAY[]::uuid[])
    INTO actual_ids FROM public.links WHERE profile_id = p_profile_id;
  IF p_expected_ids IS DISTINCT FROM actual_ids THEN
    RAISE EXCEPTION 'Order changed; reload and retry' USING ERRCODE = '40001';
  END IF;
  IF p_ordered_ids IS NULL OR cardinality(p_ordered_ids) <> cardinality(actual_ids)
     OR NOT (p_ordered_ids @> actual_ids) THEN
    RAISE EXCEPTION 'Order must contain every owned item exactly once' USING ERRCODE = '22023';
  END IF;
  UPDATE public.links AS item SET display_order = (ordered.position - 1)::integer
    FROM unnest(p_ordered_ids) WITH ORDINALITY AS ordered(id, position)
    WHERE item.id = ordered.id AND item.profile_id = p_profile_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_links(uuid,uuid[],uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_links(uuid,uuid[],uuid[]) TO authenticated;

CREATE FUNCTION public.reorder_projects(p_profile_id uuid, p_expected_ids uuid[], p_ordered_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE actual_ids uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.profiles
    WHERE id = p_profile_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not owned by caller' USING ERRCODE = '42501';
  END IF;
  -- Lock all existing children; the profile lock also serializes concurrent
  -- reorder calls and conflicts with foreign-key checks for new children.
  PERFORM 1 FROM public.projects WHERE profile_id = p_profile_id FOR UPDATE;
  SELECT COALESCE(array_agg(id ORDER BY display_order, id), ARRAY[]::uuid[])
    INTO actual_ids FROM public.projects WHERE profile_id = p_profile_id;
  IF p_expected_ids IS DISTINCT FROM actual_ids THEN
    RAISE EXCEPTION 'Order changed; reload and retry' USING ERRCODE = '40001';
  END IF;
  IF p_ordered_ids IS NULL OR cardinality(p_ordered_ids) <> cardinality(actual_ids)
     OR NOT (p_ordered_ids @> actual_ids) THEN
    RAISE EXCEPTION 'Order must contain every owned item exactly once' USING ERRCODE = '22023';
  END IF;
  UPDATE public.projects AS item SET display_order = (ordered.position - 1)::integer
    FROM unnest(p_ordered_ids) WITH ORDINALITY AS ordered(id, position)
    WHERE item.id = ordered.id AND item.profile_id = p_profile_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_projects(uuid,uuid[],uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_projects(uuid,uuid[],uuid[]) TO authenticated;
