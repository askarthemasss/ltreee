-- Preserve existing colliding names and all unrelated writes; reject only new/changed names.
CREATE FUNCTION public.enforce_reserved_username() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.username IS NOT DISTINCT FROM OLD.username THEN RETURN NEW; END IF;
  END IF;
  IF NEW.username IN (
    'login','signup','dashboard','settings','api','admin','auth','about','pricing',
    'terms','privacy','help','support','explore','new','me','root','static','assets',
    'public','robots','sitemap','embed',
    'arena','leaderboard','mcp','oauth','developers','examples','reset-password','private','analytics',
    'free-link-in-bio','instagram-bio-link','link-in-bio','linktree-alternative'
  ) THEN
    RAISE EXCEPTION 'That username is reserved' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_reserved_username
BEFORE INSERT OR UPDATE OF username ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_reserved_username();
-- No user is renamed. Existing colliding users can still edit their profile
-- and explicitly select a different username through the dashboard.
